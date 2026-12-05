import { useEffect, useState } from "react";
import { CleanerCheckIn } from "./CleanerCheckIn";
import { practiceService } from "../services/practice";
import type { PracticeLocation } from "../services/practiceClock";

type Props = {
  propertyName: string;
  onStart: (location: PracticeLocation) => string | null;
  onCancel: () => void;
};

export function PracticeClockDialog({ propertyName, onStart, onCancel }: Props) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const job = practiceService.getTodayJob();
  return <>
    <h2 id="dialog-title">Check in to your assigned job</h2>
    <CleanerCheckIn compact job={job.name === propertyName ? job : null} session={null} finished={false} elapsed="00:00:00" now={now}
      onStart={onStart} onContinue={onCancel} onProfile={onCancel} onAbout={onCancel} />
    <button type="button" className="text-button dialog-return" onClick={onCancel}>Cancel and return</button>
  </>;
}
