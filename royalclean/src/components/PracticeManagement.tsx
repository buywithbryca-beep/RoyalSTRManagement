import { getPracticeRooms } from "../services/practiceRoomConfig";
import { PracticePhotos } from "./PracticePhotos";

export function PracticeManagement({
  jobId,
  locked,
}: {
  jobId: string;
  locked: boolean;
}) {
  return (
    <section className="section-preview flow-section">
      <div>
        <p className="eyebrow">ISOLATED LOCAL ROLE DEMONSTRATION</p>
        <h2>Practice management</h2>
      </div>
      <p className="flow-status">
        This is not authenticated RoyalSTR management. Changes affect only this
        device's fictional practice property. Real management controls must use
        existing RoyalSTR permissions and records.
      </p>
      {locked && (
        <p className="flow-status">
          This practice cleaning record is finished. Photo changes are locked to
          preserve the submitted local snapshot.
        </p>
      )}
      <section>
        <h3>Property hero photograph</h3>
        <p>
          Use a fictional practice photo. The completed screen layout stays the
          same.
        </p>
        <PracticePhotos
          jobId={jobId}
          scope="hero"
          keyName="property"
          editable={!locked}
        />
      </section>
      {getPracticeRooms(jobId).map((room) => (
        <section key={room.id}>
          <h3>{room.name} reference photographs</h3>
          <p>
            {room.instructions} These photographs are read only for the cleaner
            and never count as cleaning evidence.
          </p>
          <PracticePhotos
            jobId={jobId}
            scope="reference"
            keyName={room.id}
            editable={!locked}
          />
        </section>
      ))}
    </section>
  );
}
