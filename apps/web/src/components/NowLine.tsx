export function NowLine({ now: _now }: { now: Date }) {
  return (
    <div className="flex items-center gap-2 -mx-1 select-none" aria-label="Зараз">
      <div className="w-2.5 h-2.5 rounded-full bg-app-danger shrink-0" />
      <div className="flex-1 h-px bg-app-danger" />
    </div>
  );
}
