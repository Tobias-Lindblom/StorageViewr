const stockholmHour = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Stockholm", hour: "numeric", hourCycle: "h23",
});

export function dashboardGreeting(now = new Date()) {
  const hour = Number(stockholmHour.format(now));
  if (hour < 5) return "Hej";
  if (hour < 10) return "God morgon";
  if (hour < 12) return "God förmiddag";
  if (hour < 18) return "God eftermiddag";
  return "God kväll";
}
