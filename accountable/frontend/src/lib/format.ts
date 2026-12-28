export function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function formatDate(value: string | null): string {
  if (!value) return "No date";
  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString(
    "en-US",
    {
      month: "short",
      day: "numeric",
      year:
        new Date().getFullYear() === Number(value.slice(0, 4))
          ? undefined
          : "numeric",
    },
  );
}

export function isLate(
  stage: string,
  closeDate: string | null,
  today = new Date(),
): boolean {
  return (
    !["Won", "Lost"].includes(stage) &&
    closeDate !== null &&
    closeDate.slice(0, 10) < today.toISOString().slice(0, 10)
  );
}
