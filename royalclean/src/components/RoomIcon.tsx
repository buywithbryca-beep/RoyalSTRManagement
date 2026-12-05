import {
  BathtubIcon,
  BedIcon,
  CookingPotIcon,
  CouchIcon,
  DoorOpenIcon,
  SquaresFourIcon,
  SunHorizonIcon,
  WashingMachineIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

// Presentation only: room identity, configuration and saved work are unchanged.
const roomIcons: Record<string, Icon> = {
  entry: DoorOpenIcon,
  kitchen: CookingPotIcon,
  "living room": CouchIcon,
  "primary bedroom": BedIcon,
  "bedroom 2": BedIcon,
  bathroom: BathtubIcon,
  laundry: WashingMachineIcon,
  balcony: SunHorizonIcon,
};

export function getRoomIcon(roomName: string): Icon {
  return roomIcons[roomName.trim().toLowerCase()] ?? SquaresFourIcon;
}

export function RoomIcon({ roomName, size = 27 }: { roomName: string; size?: number }) {
  const Icon = getRoomIcon(roomName);
  return <Icon size={size} weight="duotone" aria-hidden="true" />;
}
