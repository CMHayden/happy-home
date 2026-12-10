/**
 * Local LAN client for Mitsubishi Heavy WF-RAC / Smart M-Air modules.
 * Protocol adapted from homebridge-mhi-wfrac (MIT).
 */

import http from "node:http";
import https from "node:https";
import { DeviceStatus } from "@/lib/aircon/device-status";

export type Protocol = "http" | "https";

type ApiResponse = {
  command?: string;
  result?: number | string;
  contents?: Record<string, unknown>;
};

type StatusResponse = {
  airconStat: string;
  expires?: number;
};

export type DeviceInfo = {
  airconId: string;
  macAddress: string;
  apMode: number;
};

export class DeviceConnectionError extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = "DeviceConnectionError";
  }
}

export class DeviceResponseError extends Error {
  constructor(
    message: string,
    readonly response?: unknown,
  ) {
    super(message);
    this.name = "DeviceResponseError";
  }
}

export class WriteRefusedError extends DeviceResponseError {
  constructor(
    message: string,
    readonly result: number,
    readonly expires: number | null,
  ) {
    super(message);
    this.name = "WriteRefusedError";
  }
}

export class NotRegisteredError extends DeviceResponseError {
  constructor(message: string) {
    super(message);
    this.name = "NotRegisteredError";
  }
}

const WRITE_REFUSED_RESULTS = new Set([1, 11, 12]);
const RESULT_NOT_REGISTERED = 2;
const DEFAULT_PORT = 51443;
const DEFAULT_TIMEOUT_MS = 20_000;
const MIN_REQUEST_GAP_MS = 1000;

export type WfRacClientOptions = {
  host: string;
  port?: number;
  operatorId: string;
  deviceId: string;
  airconId?: string;
  timezone?: string;
};

export class WfRacClient {
  private readonly host: string;
  private readonly port: number;
  private operatorId: string;
  private deviceId: string;
  private airconId: string;
  private readonly timezone: string;
  private protocol: Protocol | null = null;
  private preferredProtocol: Protocol | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private nextRequestAfter = 0;
  private registered = false;
  private accountApiVer: "1.0" | "2.0" = "1.0";

  status: DeviceStatus | null = null;

  private readonly httpsAgent = new https.Agent({
    rejectUnauthorized: false,
    secureProtocol: "TLSv1_2_method",
    ALPNProtocols: ["http/1.1"],
    keepAlive: false,
  });

  constructor(options: WfRacClientOptions) {
    this.host = options.host;
    this.port = options.port ?? DEFAULT_PORT;
    this.operatorId = options.operatorId;
    this.deviceId = options.deviceId;
    this.airconId = options.airconId ?? options.deviceId;
    this.timezone = options.timezone ?? "Australia/Perth";
  }

  getAirconId() {
    return this.airconId;
  }

  async getDeviceInfo(): Promise<DeviceInfo> {
    const response = await this.call("getDeviceInfo", null, { retries: 1 });
    const contents = response.contents as Partial<DeviceInfo> | undefined;
    if (!contents?.airconId) {
      throw new DeviceResponseError(
        `getDeviceInfo failed for ${this.host}: ${JSON.stringify(response)}`,
        response,
      );
    }
    this.airconId = contents.airconId;
    return contents as DeviceInfo;
  }

  async getStatus(): Promise<DeviceStatus> {
    const response = await this.call(
      "getAirconStat",
      { airconId: this.airconId },
      // These modules flake under concurrent polls (Next + worker); one retry
      // avoids painting the unit "offline" on a single dropped request.
      { retries: 1 },
    );
    return this.applyStatusResponse(response);
  }

  async ensureRegistered(): Promise<void> {
    if (this.registered) return;
    if (!this.airconId || this.airconId === this.deviceId) {
      await this.getDeviceInfo();
    }
    const result = await this.register(this.timezone);
    if (result === "full") {
      // Newer firmware: commands must use the unit's own identity.
      this.operatorId = this.airconId;
      this.deviceId = this.airconId;
      this.accountApiVer = "2.0";
      const retry = await this.register(this.timezone);
      if (retry === "full") {
        throw new NotRegisteredError(
          `Aircon at ${this.host} has no free remote slots. Remove an unused remote in Smart M-Air.`,
        );
      }
    }
    this.registered = true;
  }

  async setStatus(status: DeviceStatus): Promise<DeviceStatus> {
    await this.ensureRegistered();

    const trySet = async (apiVer: "1.0" | "2.0") => {
      const contents = {
        airconId: this.airconId,
        airconStat: status.toBase64(),
      };
      return this.call("setAirconStat", contents, {
        retries: 1,
        apiVer,
        includeOpeMode: apiVer === "2.0",
      });
    };

    let response = await trySet(this.accountApiVer);
    let result = resultCode(response);

    if (result === RESULT_NOT_REGISTERED && this.accountApiVer === "1.0") {
      this.operatorId = this.airconId;
      this.deviceId = this.airconId;
      this.accountApiVer = "2.0";
      this.registered = false;
      await this.ensureRegistered();
      response = await trySet("2.0");
      result = resultCode(response);
    }

    if (WRITE_REFUSED_RESULTS.has(result)) {
      const expires =
        (response.contents as StatusResponse | undefined)?.expires ?? null;
      throw new WriteRefusedError(
        `Aircon at ${this.host} refused the command (another controller may hold the write lock). Try again in a minute.`,
        result,
        expires,
      );
    }
    if (result === RESULT_NOT_REGISTERED) {
      throw new NotRegisteredError(
        `Aircon at ${this.host} does not recognize this controller. Check AIRCON_OPERATOR_ID.`,
      );
    }
    return this.applyStatusResponse(response);
  }

  private async register(timezone: string): Promise<"registered" | "full"> {
    const response = await this.call(
      "updateAccountInfo",
      {
        accountId: this.operatorId,
        airconId: this.airconId,
        remote: 0,
        timezone,
      },
      {
        retries: 1,
        apiVer: this.accountApiVer,
        includeOpeMode: this.accountApiVer === "2.0",
      },
    );
    return resultCode(response) === RESULT_NOT_REGISTERED
      ? "full"
      : "registered";
  }

  private applyStatusResponse(response: ApiResponse): DeviceStatus {
    const contents = response.contents as StatusResponse | undefined;
    if (typeof contents?.airconStat !== "string") {
      throw new DeviceResponseError(
        `Aircon at ${this.host} answered without state: ${JSON.stringify(response)}`,
        response,
      );
    }
    this.status = DeviceStatus.fromBase64(contents.airconStat);
    return this.status;
  }

  private call(
    command: string,
    contents: Record<string, unknown> | null,
    options: {
      retries: number;
      apiVer?: "1.0" | "2.0";
      includeOpeMode?: boolean;
    },
  ): Promise<ApiResponse> {
    const run = async (): Promise<ApiResponse> => {
      let lastError: unknown;
      for (let attempt = 0; attempt <= options.retries; attempt++) {
        try {
          return await this.send(command, contents, options);
        } catch (error) {
          lastError = error;
          if (
            !(error instanceof DeviceConnectionError) ||
            attempt === options.retries
          ) {
            throw error;
          }
          await sleep(1000 * 2 ** attempt);
        }
      }
      throw lastError;
    };

    const result = this.queue.then(run, run);
    this.queue = result.catch(() => undefined);
    return result;
  }

  private async send(
    command: string,
    contents: Record<string, unknown> | null,
    options: {
      apiVer?: "1.0" | "2.0";
      includeOpeMode?: boolean;
    },
  ): Promise<ApiResponse> {
    const bodyObj: Record<string, unknown> = {
      apiVer: options.apiVer ?? "1.0",
      command,
      deviceId: this.deviceId,
      operatorId: this.operatorId,
      timestamp: Math.floor(Date.now() / 1000),
    };
    if (options.includeOpeMode) {
      bodyObj.opemode = 0;
    }
    if (contents) {
      bodyObj.contents = contents;
    }
    const body = JSON.stringify(bodyObj);

    if (this.protocol) {
      try {
        return await this.post(this.protocol, command, body);
      } catch (error) {
        if (error instanceof DeviceConnectionError) {
          this.preferredProtocol = this.protocol;
          this.protocol = null;
        }
        throw error;
      }
    }

    // Smart M-Air Wi‑Fi modules speak plain HTTP on :51443. Trying HTTPS first
    // just burns a failed TLS handshake on every cold client (and can clear a
    // working protocol after a transient blip).
    const candidates: Protocol[] =
      this.preferredProtocol === "https"
        ? ["https", "http"]
        : ["http", "https"];
    let lastError: unknown;
    let responseError: DeviceResponseError | null = null;
    for (const protocol of candidates) {
      try {
        const response = await this.post(protocol, command, body);
        this.protocol = protocol;
        this.preferredProtocol = protocol;
        return response;
      } catch (error) {
        lastError = error;
        if (error instanceof DeviceResponseError) {
          responseError ??= error;
        }
      }
    }
    throw responseError ?? lastError;
  }

  private async post(
    protocol: Protocol,
    command: string,
    body: string,
  ): Promise<ApiResponse> {
    const waitMs = this.nextRequestAfter - Date.now();
    if (waitMs > 0) {
      await sleep(waitMs);
    }

    const path = `/beaver/command/${command}`;
    try {
      const { statusCode, text } = await requestText({
        protocol,
        host: this.host,
        port: this.port,
        path,
        body,
        timeoutMs: DEFAULT_TIMEOUT_MS,
        httpsAgent: protocol === "https" ? this.httpsAgent : undefined,
      });
      return this.parseResponse(command, statusCode, text);
    } catch (error) {
      if (error instanceof DeviceResponseError) throw error;
      throw new DeviceConnectionError(
        `Could not reach ${this.host} over ${protocol.toUpperCase()}: ${String(error)}`,
        error,
      );
    } finally {
      this.nextRequestAfter = Date.now() + MIN_REQUEST_GAP_MS;
    }
  }

  private parseResponse(
    command: string,
    httpStatus: number,
    text: string,
  ): ApiResponse {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    if (parsed === null || typeof parsed !== "object") {
      const detail =
        httpStatus >= 400
          ? `HTTP ${httpStatus}: ${text.slice(0, 300)}`
          : `a malformed body: ${text.slice(0, 300)}`;
      throw new DeviceResponseError(
        `Aircon at ${this.host} answered ${command} with ${detail}`,
        text,
      );
    }
    if (httpStatus >= 400) {
      throw new DeviceResponseError(
        `Aircon at ${this.host} answered ${command} with HTTP ${httpStatus}: ${text.slice(0, 300)}`,
        parsed,
      );
    }
    return parsed as ApiResponse;
  }
}

function resultCode(response: ApiResponse): number {
  const raw = response.result;
  if (raw === undefined || raw === null) return 0;
  const code = Number(raw);
  return Number.isFinite(code) ? code : 0;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function requestText(options: {
  protocol: Protocol;
  host: string;
  port: number;
  path: string;
  body: string;
  timeoutMs: number;
  httpsAgent?: https.Agent;
}): Promise<{ statusCode: number; text: string }> {
  const { protocol, host, port, path, body, timeoutMs, httpsAgent } = options;
  const transport = protocol === "https" ? https : http;

  return new Promise((resolve, reject) => {
    const req = transport.request(
      {
        host,
        port,
        path,
        method: "POST",
        agent: httpsAgent,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Length": Buffer.byteLength(body),
          "User-Agent": "smartmair_app[1.4.005]",
          Accept: "*/*",
          Connection: "close",
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          resolve({
            statusCode: res.statusCode ?? 0,
            text: Buffer.concat(chunks).toString("utf8"),
          });
        });
      },
    );

    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error(`timeout after ${timeoutMs}ms`));
    });
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}
