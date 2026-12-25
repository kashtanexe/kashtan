/** Who runs this site. Set by the owner before going live; unset lines are simply not shown. */
export function company() {
  const e = process.env;
  return {
    name: e.COMPANY_NAME?.trim() || "FILTR",
    address: e.COMPANY_ADDRESS?.trim() || null,
    registration: e.COMPANY_REGISTRATION?.trim() || null,
    director: e.COMPANY_DIRECTOR?.trim() || null,
    email: e.CONTACT_EMAIL?.trim() || "contact@filtr.example",
  };
}
