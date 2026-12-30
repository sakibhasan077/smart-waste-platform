const dateFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
});

const parseDateValue = (value: string | undefined): Date | null => {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const formatServiceAreaDate = (value: string | undefined): string => {
  const date = parseDateValue(value);
  return date ? dateFormatter.format(date) : "—";
};
