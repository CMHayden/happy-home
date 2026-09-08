/** Raw Home Assistant REST API shapes. */

export type HAEntityState = {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
  last_changed: string;
  last_updated: string;
};

export type HAConfig = {
  url: string;
  token: string;
};

export type VehicleEntityConfig = {
  name: string;
  model?: string;
  soc?: string;
  charging?: string;
  evRange?: string;
  fuelRange?: string;
  totalRange?: string;
  chargePower?: string;
  chargeTime?: string;
  odometer?: string;
  tyreFrontLeft?: string;
  tyreFrontRight?: string;
  tyreRearLeft?: string;
  tyreRearRight?: string;
  doors?: string;
  lock?: string;
  online?: string;
};
