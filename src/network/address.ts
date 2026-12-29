/** Sums with IPv4 addresses. A network is written as its first address and a length: 10.20.12.0/24. */

export function isAddress(text: string): boolean {
  const parts = text.split('.');
  return parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

export function number(ip: string): number {
  return ip.split('.').reduce((sum, part) => sum * 256 + Number(part), 0);
}

export function address(value: number): string {
  return [24, 16, 8, 0].map((shift) => Math.floor(value / 2 ** shift) % 256).join('.');
}

export function networkOf(ip: string, length: number): string {
  const size = 2 ** (32 - length);
  return address(Math.floor(number(ip) / size) * size);
}

export function lastOf(ip: string, length: number): string {
  return address(number(networkOf(ip, length)) + 2 ** (32 - length) - 1);
}

export function isIn(ip: string, network: string, length: number): boolean {
  return networkOf(ip, length) === networkOf(network, length);
}

/** 24 as 255.255.255.0 */
export function mask(length: number): string {
  return address(2 ** 32 - 2 ** (32 - length));
}

/** 255.255.255.0 as 24, or nothing when it isn't a mask. */
export function lengthOf(text: string): number | undefined {
  for (let length = 0; length <= 32; length++) if (mask(length) === text) return length;
  return undefined;
}
