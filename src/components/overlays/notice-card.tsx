import { useEffect } from "react";
import { satchel, useSatchelStore } from "@/store/satchel-store";

const VISIBLE_MS = 3600;

/** A short message that comes and goes by itself. */
export function NoticeCard() {
  const notice = useSatchelStore((state) => state.notice);
  const id = notice?.id;
  useEffect(() => {
    if (id === undefined) return;
    const timer = setTimeout(() => satchel.forget(id), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [id]);

  return (
    <div role="status" className="empty:hidden">
      {notice && (
        <p key={notice.id} className="animate-settle rounded-full bg-parchment px-5 py-2 font-bold shadow-soft">
          {notice.text}
        </p>
      )}
    </div>
  );
}
