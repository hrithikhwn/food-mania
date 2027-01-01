export type GuestType = 'regular' | 'business' | 'grandma' | 'kid';

/** secondsPerHeart: how long each heart lasts while waiting. tipPerHeart: dollars per heart left when paying. */
export const GUEST_TYPES: Record<GuestType, { name: string; secondsPerHeart: number; tipPerHeart: number }> = {
  regular: { name: 'Regular', secondsPerHeart: 12, tipPerHeart: 2 },
  business: { name: 'Business', secondsPerHeart: 8, tipPerHeart: 4 },
  grandma: { name: 'Grandma', secondsPerHeart: 20, tipPerHeart: 1 },
  kid: { name: 'Kid', secondsPerHeart: 8, tipPerHeart: 2 },
};
