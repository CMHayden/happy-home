/**
 * CRC16-CCITT for WF-RAC airconStat blobs: poly 0x1021, init 0xFFFF,
 * no reflection, no final XOR. Appended little-endian per block.
 *
 * Ported from homebridge-mhi-wfrac / pywfrac (MIT).
 */

export function crc16ccitt(data: readonly number[]): number {
  let crc = 0xffff;
  for (const value of data) {
    const byte = value & 0xff;
    for (let bit = 0; bit < 8; bit++) {
      const inputBit = ((byte >> (7 - bit)) & 1) === 1;
      const topBit = ((crc >> 15) & 1) === 1;
      crc = (crc << 1) & 0xffff;
      if (inputBit !== topBit) {
        crc ^= 0x1021;
      }
    }
  }
  return crc;
}

export function appendCrc16(data: readonly number[]): number[] {
  const crc = crc16ccitt(data);
  return [...data, crc & 0xff, (crc >> 8) & 0xff];
}
