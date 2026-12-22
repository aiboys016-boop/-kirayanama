/** Agreed resident rent overrides the room's advertised rate, including zero. */
export const residentMonthlyRent = (profile, room) => profile?.rentAmount ?? room?.rentAmount ?? 0;
