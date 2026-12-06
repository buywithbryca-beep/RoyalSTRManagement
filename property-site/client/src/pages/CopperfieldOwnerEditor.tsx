import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  LoaderCircle,
  LogOut,
  MapPin,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { Link } from "wouter";
import {
  copperfieldCollectionDetails,
  copperfieldSupabase,
  normaliseWebsite,
  type CopperfieldGuideCollection,
  type CopperfieldGuidePlace,
} from "@/lib/copperfieldGuidePlaces";

const EMPTY_PLACE: Omit<CopperfieldGuidePlace, "id"> = {
  name: "",
  category: "",
  blurb: "",
  website: "",
  image_url: "",
  secondary_image_url: "",
  secondary_image_caption: "",
  display_order: 0,
  is_published: true,
};

type OwnerStatus = "checking" | "signed-out" | "ready" | "not-authorized";

function OwnerTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.2rem] border border-[#DCEBF1] bg-white px-4 py-3 shadow-[0_7px_18px_rgba(27,79,104,0.05)]">
      <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#7596A6]">
        {label}
      </p>
      <p className="mt-1 text-lg font-extrabold tracking-[-0.035em] text-[#1D4B63]">
        {value}
      </p>
    </div>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#5E8AA0]">
      {children}
    </label>
  );
}

function LoadingScreen() {
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_10%_0%,#F5FBFE_0%,#ECF4F7_42%,#E4EEF2_100%)] p-5">
      <div className="mx-auto flex min-h-[calc(100vh-2.5rem)] max-w-lg flex-col items-center justify-center rounded-[2rem] bg-white px-8 text-center shadow-[0_22px_60px_rgba(18,57,77,0.14)]">
        <LoaderCircle className="h-7 w-7 animate-spin text-[#287696]" />
        <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#7197AA]">
          Copperfield owner workspace
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-[-0.04em] text-[#1E4D66]">
          Opening your editor
        </h1>
      </div>
    </main>
  );
}

export default function CopperfieldOwnerEditor() {
  const [status, setStatus] = useState<OwnerStatus>("checking");
  const [email, setEmail] = useState("");
  const [magicEmail, setMagicEmail] = useState("");
  const [activeCollection, setActiveCollection] =
    useState<CopperfieldGuideCollection>("favourites");
  const [places, setPlaces] = useState<CopperfieldGuidePlace[]>([]);
  const [draft, setDraft] = useState<
    Omit<CopperfieldGuidePlace, "id"> & { id?: string }
  >(EMPTY_PLACE);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const publishedCount = useMemo(
    () => places.filter(place => place.is_published).length,
    [places]
  );
  const collection = copperfieldCollectionDetails[activeCollection];

  const setNotice = (nextMessage = "", nextError = "") => {
    setMessage(nextMessage);
    setError(nextError);
  };

  const loadPlaces = async (
    collectionToLoad: CopperfieldGuideCollection = activeCollection
  ) => {
    if (!copperfieldSupabase) return;
    setLoadingPlaces(true);
    const { data, error: loadError } = await copperfieldSupabase
      .from(copperfieldCollectionDetails[collectionToLoad].table)
      .select(
        "id, name, category, blurb, website, image_url, secondary_image_url, secondary_image_caption, display_order, is_published, created_at, updated_at"
      )
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true });
    setLoadingPlaces(false);
    if (loadError) {
      setStatus("not-authorized");
      setNotice(
        "",
        "Your account is signed in, but it is not approved for this owner workspace yet. Add your email to the Copperfield owner allowlist after applying the migration."
      );
      return;
    }
    setPlaces(data as CopperfieldGuidePlace[]);
    setStatus("ready");
  };

  useEffect(() => {
    document.title = "Copperfield Owner Editor | RoyalSTR";
    let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const priorRobots = robots?.content;
    const hadRobots = Boolean(robots);
    if (!robots) {
      robots = document.createElement("meta");
      robots.name = "robots";
      document.head.appendChild(robots);
    }
    robots.content = "noindex, nofollow, noarchive";

    if (!copperfieldSupabase) {
      setStatus("not-authorized");
      setNotice(
        "",
        "Supabase browser configuration is unavailable for the owner editor."
      );
      return () => {
        if (hadRobots && robots) robots.content = priorRobots ?? "";
        else robots?.remove();
      };
    }

    let active = true;
    void copperfieldSupabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const sessionEmail = data.session?.user.email ?? "";
      setEmail(sessionEmail);
      if (!sessionEmail) setStatus("signed-out");
      else void loadPlaces();
    });

    const { data: listener } = copperfieldSupabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!active) return;
        const sessionEmail = session?.user.email ?? "";
        setEmail(sessionEmail);
        if (!sessionEmail) {
          setStatus("signed-out");
          setPlaces([]);
        } else {
          void loadPlaces();
        }
      }
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
      if (hadRobots && robots) robots.content = priorRobots ?? "";
      else robots?.remove();
    };
  }, []);

  useEffect(() => {
    if (status !== "ready") return;
    setEditingId(null);
    setDraft({ ...EMPTY_PLACE, display_order: 0 });
    setNotice();
    void loadPlaces(activeCollection);
  }, [activeCollection]);

  const sendMagicLink = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!copperfieldSupabase || !magicEmail.trim()) return;
    setSaving(true);
    setNotice();
    const { error: authError } = await copperfieldSupabase.auth.signInWithOtp({
      email: magicEmail.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/copperfield-owner`,
      },
    });
    setSaving(false);
    if (authError) {
      setNotice("", authError.message);
      return;
    }
    setNotice(
      "Check your email for the secure sign-in link. Return here after opening it."
    );
  };

  const beginNewPlace = () => {
    setEditingId(null);
    setDraft({ ...EMPTY_PLACE, display_order: places.length + 1 });
    setNotice();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const editPlace = (place: CopperfieldGuidePlace) => {
    setEditingId(place.id);
    setDraft({ ...place });
    setNotice();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const savePlace = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!copperfieldSupabase || !draft.name.trim()) {
      setNotice("", "Add at least a place name before saving.");
      return;
    }
    setSaving(true);
    setNotice();
    const values = {
      name: draft.name.trim(),
      category: draft.category.trim(),
      blurb: draft.blurb.trim(),
      website: normaliseWebsite(draft.website),
      image_url: draft.image_url.trim(),
      secondary_image_url: (draft.secondary_image_url ?? "").trim(),
      secondary_image_caption: (draft.secondary_image_caption ?? "").trim(),
      display_order: Number.isFinite(draft.display_order)
        ? draft.display_order
        : places.length + 1,
      is_published: draft.is_published,
    };
    const query = editingId
      ? copperfieldSupabase
          .from(collection.table)
          .update(values)
          .eq("id", editingId)
      : copperfieldSupabase.from(collection.table).insert(values);
    const { error: saveError } = await query;
    setSaving(false);
    if (saveError) {
      setNotice("", saveError.message);
      return;
    }
    setNotice(
      editingId
        ? `${collection.label} place updated.`
        : `Place added to ${collection.label}.`
    );
    setEditingId(null);
    setDraft({ ...EMPTY_PLACE, display_order: places.length + 2 });
    await loadPlaces(activeCollection);
  };

  const togglePublication = async (place: CopperfieldGuidePlace) => {
    if (!copperfieldSupabase) return;
    const { error: toggleError } = await copperfieldSupabase
      .from(collection.table)
      .update({ is_published: !place.is_published })
      .eq("id", place.id);
    if (toggleError) {
      setNotice("", toggleError.message);
      return;
    }
    setNotice(
      place.is_published
        ? "Place hidden from guests."
        : "Place published for guests."
    );
    await loadPlaces(activeCollection);
  };

  const movePlace = async (place: CopperfieldGuidePlace, direction: -1 | 1) => {
    const currentIndex = places.findIndex(item => item.id === place.id);
    const targetIndex = currentIndex + direction;
    if (!copperfieldSupabase || targetIndex < 0 || targetIndex >= places.length)
      return;
    const target = places[targetIndex];
    const { error: firstError } = await copperfieldSupabase
      .from(collection.table)
      .update({ display_order: target.display_order })
      .eq("id", place.id);
    if (firstError) return setNotice("", firstError.message);
    const { error: secondError } = await copperfieldSupabase
      .from(collection.table)
      .update({ display_order: place.display_order })
      .eq("id", target.id);
    if (secondError) return setNotice("", secondError.message);
    await loadPlaces(activeCollection);
  };

  const deletePlace = async (place: CopperfieldGuidePlace) => {
    if (!copperfieldSupabase) return;
    if (!window.confirm(`Delete ${place.name}? This cannot be undone.`)) return;
    const { error: deleteError } = await copperfieldSupabase
      .from(collection.table)
      .delete()
      .eq("id", place.id);
    if (deleteError) return setNotice("", deleteError.message);
    if (editingId === place.id) {
      setEditingId(null);
      setDraft({ ...EMPTY_PLACE, display_order: places.length });
    }
    setNotice("Place removed.");
    await loadPlaces(activeCollection);
  };

  const uploadImage = async (
    file?: File,
    slot: "primary" | "secondary" = "primary"
  ) => {
    if (!file || !copperfieldSupabase) return;
    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
      setNotice("", "Choose a JPG, PNG, WebP, or AVIF image under 5 MB.");
      return;
    }
    setUploading(true);
    setNotice();
    const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `owner-places/${Date.now()}-${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await copperfieldSupabase.storage
      .from("copperfield-guide-images")
      .upload(path, file, {
        cacheControl: "31536000",
        upsert: false,
        contentType: file.type,
      });
    setUploading(false);
    if (uploadError) {
      setNotice("", uploadError.message);
      return;
    }
    const { data } = copperfieldSupabase.storage
      .from("copperfield-guide-images")
      .getPublicUrl(path);
    setDraft(current => ({
      ...current,
      [slot === "primary" ? "image_url" : "secondary_image_url"]:
        data.publicUrl,
    }));
    setNotice(
      `${slot === "primary" ? "Primary" : "Secondary"} photo uploaded. Save the place to publish the change.`
    );
  };

  const signOut = async () => {
    await copperfieldSupabase?.auth.signOut();
    setNotice("Signed out.");
  };

  if (status === "checking") return <LoadingScreen />;

  if (status === "signed-out") {
    return (
      <main className="min-h-screen bg-[radial-gradient(circle_at_10%_0%,#F5FBFE_0%,#ECF4F7_42%,#E4EEF2_100%)] p-5 sm:p-8">
        <section className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-5xl overflow-hidden rounded-[2rem] bg-white shadow-[0_24px_68px_rgba(18,57,77,0.16)] md:grid-cols-[0.9fr_1.1fr]">
          <div className="bg-[#1E6384] p-8 text-white sm:p-10">
            <span className="flex h-12 w-12 items-center justify-center rounded-[1rem] bg-white/15 text-[#DCF5FE]">
              <Sparkles className="h-6 w-6" />
            </span>
            <p className="mt-16 text-[10px] font-bold uppercase tracking-[0.22em] text-[#BEE6F4]">
              RoyalSTR owner workspace
            </p>
            <h1 className="mt-4 max-w-sm text-4xl font-extrabold leading-[0.95] tracking-[-0.055em]">
              Shape your guest recommendations.
            </h1>
            <p className="mt-6 max-w-sm text-sm leading-7 text-white/82">
              Add a place, photo, blurb, website, guest visibility, and display
              order. Published entries appear in Copperfield’s public Welcome
              Guide.
            </p>
          </div>
          <form
            onSubmit={sendMagicLink}
            className="flex flex-col justify-center p-8 sm:p-12"
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#6A94A7]">
              Private access
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-[-0.045em] text-[#1E4D66]">
              Sign in with email
            </h2>
            <p className="mt-4 text-sm leading-6 text-[#627F8E]">
              Enter the email that has been approved for this owner workspace.
              We will send a secure, password-free sign-in link.
            </p>
            <label className="mt-7 block">
              <FieldLabel>Email address</FieldLabel>
              <input
                required
                type="email"
                autoComplete="email"
                value={magicEmail}
                onChange={event => setMagicEmail(event.target.value)}
                placeholder="you@example.com"
                className="mt-2 w-full rounded-[1rem] border border-[#D6E8F0] bg-[#F9FCFD] px-4 py-3.5 text-sm font-semibold text-[#1D4B63] outline-none transition focus:border-[#3A89AA] focus:ring-4 focus:ring-[#DFF2F8]"
              />
            </label>
            {error && (
              <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">
                {error}
              </p>
            )}
            {message && (
              <p className="mt-4 rounded-xl bg-[#EDF8FB] px-4 py-3 text-sm leading-6 text-[#24617C]">
                {message}
              </p>
            )}
            <button
              type="submit"
              disabled={saving}
              className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-[#1E6384] px-6 py-3.5 text-sm font-bold text-white shadow-[0_10px_20px_rgba(30,99,132,0.22)] transition hover:bg-[#174F6A] disabled:cursor-not-allowed disabled:opacity-60 active:scale-[0.97]"
            >
              {saving ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}{" "}
              Send secure sign-in link
            </button>
            <Link
              href="/copperfield-guest-guide"
              className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#307694] hover:text-[#1E5873]"
            >
              <ArrowLeft className="h-4 w-4" /> Return to guest guide
            </Link>
          </form>
        </section>
      </main>
    );
  }

  if (status === "not-authorized") {
    return (
      <main className="min-h-screen bg-[radial-gradient(circle_at_10%_0%,#F5FBFE_0%,#ECF4F7_42%,#E4EEF2_100%)] p-5 sm:p-8">
        <section className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl flex-col items-center justify-center rounded-[2rem] bg-white px-8 text-center shadow-[0_24px_68px_rgba(18,57,77,0.16)]">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E4F4F9] text-[#276E8E]">
            <ShieldCheck className="h-7 w-7" />
          </span>
          <p className="mt-7 text-[10px] font-bold uppercase tracking-[0.2em] text-[#6A94A7]">
            Copperfield owner workspace
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.045em] text-[#1E4D66]">
            Owner approval needed
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-[#67818F]">
            {error ||
              "This account has not been approved for the Copperfield owner editor."}
          </p>
          <p className="mt-3 text-sm leading-6 text-[#67818F]">
            Signed in as {email || "an unknown account"}.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-2 rounded-full bg-[#1E6384] px-5 py-3 text-sm font-bold text-white"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
            <Link
              href="/copperfield-guest-guide"
              className="inline-flex items-center gap-2 rounded-full border border-[#D6E8F0] bg-white px-5 py-3 text-sm font-bold text-[#276583]"
            >
              <ArrowLeft className="h-4 w-4" /> Guest guide
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_10%_0%,#F5FBFE_0%,#ECF4F7_42%,#E4EEF2_100%)] text-[#1D4B63]">
      <header className="border-b border-[#DCEBF1] bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-[1rem] bg-[#1E6384] text-[#DCF5FE] shadow-[0_7px_16px_rgba(24,86,115,0.22)]">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6B96AA]">
                RoyalSTR
              </p>
              <h1 className="text-lg font-extrabold tracking-[-0.04em] text-[#1E4D66]">
                Copperfield Owner Editor
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/copperfield-guest-guide"
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-2 rounded-full border border-[#D8E8EF] bg-white px-4 py-2.5 text-sm font-bold text-[#276583] sm:inline-flex"
            >
              <ExternalLink className="h-4 w-4" /> View guide
            </a>
            <button
              type="button"
              onClick={() => void signOut()}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D8E8EF] bg-white text-[#276583]"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:py-8">
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-[1.8rem] bg-[#1F617F] p-6 text-white shadow-[0_18px_38px_rgba(26,86,115,0.24)]">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#C7EAF6]">
              Your guide collection
            </p>
            <h2 className="mt-2 text-3xl font-extrabold leading-[0.96] tracking-[-0.05em]">
              Keep it current.
            </h2>
            <p className="mt-5 text-sm leading-6 text-white/80">
              Manage Our Favourites or the editable Explore picks. Guests see
              published places in the order shown.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-2 rounded-[1.1rem] bg-black/10 p-1.5">
              {(Object.keys(copperfieldCollectionDetails) as CopperfieldGuideCollection[]).map(
                collectionId => (
                  <button
                    key={collectionId}
                    type="button"
                    onClick={() => setActiveCollection(collectionId)}
                    className={`rounded-[0.8rem] px-3 py-2.5 text-xs font-extrabold transition ${activeCollection === collectionId ? "bg-white text-[#1E6384] shadow-sm" : "text-white/72 hover:bg-white/10 hover:text-white"}`}
                  >
                    {copperfieldCollectionDetails[collectionId].label}
                  </button>
                )
              )}
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <OwnerTile label="Total places" value={`${places.length}`} />
              <OwnerTile label="Published" value={`${publishedCount}`} />
            </div>
            <button
              type="button"
              onClick={beginNewPlace}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-3.5 text-sm font-bold text-[#1E6384] shadow-[0_10px_20px_rgba(0,0,0,0.10)] transition hover:bg-[#EFF9FC] active:scale-[0.97]"
            >
              <Plus className="h-4 w-4" /> Add a place
            </button>
          </div>
          <div className="mt-4 rounded-[1.45rem] border border-[#DCEBF1] bg-white p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6A94A7]">
              Signed in
            </p>
            <p className="mt-2 break-all text-sm font-bold text-[#1D4B63]">
              {email}
            </p>
          </div>
        </aside>
        <section className="space-y-6">
          <form
            onSubmit={savePlace}
            className="rounded-[1.8rem] border border-white bg-white p-5 shadow-[0_16px_36px_rgba(27,79,104,0.09)] sm:p-7"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6A94A7]">
                  {editingId ? "Edit place" : "New place"}
                </p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-[-0.045em] text-[#1E4D66]">
                  {editingId
                    ? draft.name || "Place details"
                    : `Add a ${collection.label} recommendation`}
                </h2>
              </div>
              {editingId && (
                <button
                  type="button"
                  onClick={beginNewPlace}
                  className="rounded-full border border-[#D8E8EF] px-4 py-2 text-sm font-bold text-[#276583]"
                >
                  Start new
                </button>
              )}
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label>
                <FieldLabel>Place name</FieldLabel>
                <input
                  required
                  value={draft.name}
                  onChange={event =>
                    setDraft(current => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder="Place name"
                  className="mt-2 w-full rounded-xl border border-[#D6E8F0] bg-[#F9FCFD] px-4 py-3 text-sm font-semibold outline-none focus:border-[#3A89AA] focus:ring-4 focus:ring-[#DFF2F8]"
                />
              </label>
              <label>
                <FieldLabel>Category</FieldLabel>
                <input
                  value={draft.category}
                  onChange={event =>
                    setDraft(current => ({
                      ...current,
                      category: event.target.value,
                    }))
                  }
                  placeholder="Food, activity, or shopping"
                  className="mt-2 w-full rounded-xl border border-[#D6E8F0] bg-[#F9FCFD] px-4 py-3 text-sm font-semibold outline-none focus:border-[#3A89AA] focus:ring-4 focus:ring-[#DFF2F8]"
                />
              </label>
            </div>
            <label className="mt-4 block">
              <FieldLabel>Guest blurb</FieldLabel>
              <textarea
                required
                rows={4}
                value={draft.blurb}
                onChange={event =>
                  setDraft(current => ({
                    ...current,
                    blurb: event.target.value,
                  }))
                }
                placeholder="Why guests should know about this place."
                className="mt-2 w-full resize-y rounded-xl border border-[#D6E8F0] bg-[#F9FCFD] px-4 py-3 text-sm leading-6 outline-none focus:border-[#3A89AA] focus:ring-4 focus:ring-[#DFF2F8]"
              />
            </label>
            <label className="mt-4 block">
              <FieldLabel>Website link</FieldLabel>
              <input
                value={draft.website}
                onChange={event =>
                  setDraft(current => ({
                    ...current,
                    website: event.target.value,
                  }))
                }
                placeholder="https://example.com"
                className="mt-2 w-full rounded-xl border border-[#D6E8F0] bg-[#F9FCFD] px-4 py-3 text-sm outline-none focus:border-[#3A89AA] focus:ring-4 focus:ring-[#DFF2F8]"
              />
            </label>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel>Place photo</FieldLabel>
                <div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-[#BFDCE8] bg-[#F4FAFC] p-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#1E6384] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#174F6A]">
                    <Upload className="h-4 w-4" />{" "}
                    {uploading ? "Uploading" : "Upload photo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="sr-only"
                      disabled={uploading}
                      onChange={event =>
                        void uploadImage(event.target.files?.[0], "primary")
                      }
                    />
                  </label>
                  <span className="text-xs leading-5 text-[#67818F]">
                    JPG, PNG, WebP, or AVIF. Maximum 5 MB.
                  </span>
                </div>
              </div>
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <FieldLabel>Secondary photo (optional)</FieldLabel>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7895A3]">
                    Optional
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-[#9EB9D0] bg-[#EEF3F9] p-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#496989] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#385773]">
                    <Upload className="h-4 w-4" /> Upload second photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="sr-only"
                      disabled={uploading}
                      onChange={event =>
                        void uploadImage(event.target.files?.[0], "secondary")
                      }
                    />
                  </label>
                  <span className="text-xs leading-5 text-[#5D748B]">
                    Add a map, detail, or alternate view.
                  </span>
                </div>
                <label className="mt-3 block">
                  <FieldLabel>Secondary photo caption</FieldLabel>
                  <input
                    value={draft.secondary_image_caption}
                    onChange={event =>
                      setDraft(current => ({
                        ...current,
                        secondary_image_caption: event.target.value,
                      }))
                    }
                    placeholder="Optional caption"
                    className="mt-2 w-full rounded-xl border border-[#C7D5E3] bg-[#F7F9FC] px-4 py-3 text-sm outline-none focus:border-[#496989] focus:ring-4 focus:ring-[#E0E8F2]"
                  />
                </label>
              </div>
              <label className="flex items-end gap-3 rounded-xl border border-[#D6E8F0] bg-[#F9FCFD] px-4 py-3">
                <input
                  type="checkbox"
                  checked={draft.is_published}
                  onChange={event =>
                    setDraft(current => ({
                      ...current,
                      is_published: event.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[#1E6384]"
                />
                <span className="text-sm font-bold text-[#1D4B63]">
                  Publish to guests
                </span>
              </label>
            </div>
            {draft.image_url && (
              <div className="mt-4 overflow-hidden rounded-[1.2rem] border border-[#DCEBF1] bg-[#F3F9FB]">
                <img
                  src={draft.image_url}
                  alt="Place preview"
                  className="h-44 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft(current => ({ ...current, image_url: "" }))
                  }
                  className="flex w-full items-center justify-center gap-2 border-t border-[#DCEBF1] px-4 py-2.5 text-xs font-bold text-[#537B8D] hover:bg-[#EAF5F8]"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove primary photo
                </button>
              </div>
            )}
            {draft.secondary_image_url && (
              <div className="mt-4 overflow-hidden rounded-[1.2rem] border border-[#B9CADD] bg-[#EEF3F9]">
                <img
                  src={draft.secondary_image_url}
                  alt={draft.secondary_image_caption || "Secondary place preview"}
                  className="h-44 w-full object-cover"
                />
                <div className="flex items-center justify-between gap-3 border-t border-[#B9CADD] px-4 py-2.5">
                  <span className="min-w-0 truncate text-xs font-semibold text-[#5D748B]">
                    {draft.secondary_image_caption || "Secondary photo preview"}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft(current => ({
                        ...current,
                        secondary_image_url: "",
                        secondary_image_caption: "",
                      }))
                    }
                    className="inline-flex shrink-0 items-center gap-2 text-xs font-bold text-[#496989] hover:text-[#385773]"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>
            )}
            {error && (
              <p className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">
                {error}
              </p>
            )}
            {message && (
              <p className="mt-5 rounded-xl bg-[#EDF8FB] px-4 py-3 text-sm leading-6 text-[#24617C]">
                {message}
              </p>
            )}
            <button
              type="submit"
              disabled={saving || uploading}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#1E6384] px-6 py-3.5 text-sm font-bold text-white shadow-[0_10px_20px_rgba(30,99,132,0.22)] transition hover:bg-[#174F6A] disabled:cursor-not-allowed disabled:opacity-60 active:scale-[0.97]"
            >
              {saving ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {editingId ? "Save changes" : "Add place"}
            </button>
          </form>
          <section className="rounded-[1.8rem] border border-white bg-white p-5 shadow-[0_16px_36px_rgba(27,79,104,0.09)] sm:p-7">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6A94A7]">
                  Guide order
                </p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-[-0.045em] text-[#1E4D66]">
                  {collection.label}
                </h2>
              </div>
              {loadingPlaces && (
                <LoaderCircle className="h-5 w-5 animate-spin text-[#2A7899]" />
              )}
            </div>
            <div className="mt-5 space-y-3">
              {places.length === 0 ? (
                <div className="rounded-[1.3rem] border border-dashed border-[#C8E0E9] bg-[#F6FBFC] p-6 text-sm leading-6 text-[#63808E]">
                  No places are in the database yet. Add your first guest
                  recommendation above.
                </div>
              ) : (
                places.map((place, index) => (
                  <article
                    key={place.id}
                    className="flex flex-col gap-4 rounded-[1.35rem] border border-[#E0ECF1] bg-[#FBFDFE] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="h-20 w-full shrink-0 overflow-hidden rounded-xl bg-[#E5F2F6] sm:w-28">
                      {place.image_url ? (
                        <img
                          src={place.image_url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="flex h-full items-center justify-center text-[#78A0B2]">
                          <ImagePlus className="h-5 w-5" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold text-[#1D4B63]">
                          {place.name}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.13em] ${place.is_published ? "bg-[#E3F5F8] text-[#23718D]" : "bg-[#F1F3F4] text-[#70808A]"}`}
                        >
                          {place.is_published ? "Published" : "Hidden"}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm leading-5 text-[#66818F]">
                        {place.blurb || "No guest blurb yet."}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void movePlace(place, -1)}
                        disabled={index === 0}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D8E8EF] text-[#276583] disabled:opacity-35"
                        aria-label={`Move ${place.name} up`}
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void movePlace(place, 1)}
                        disabled={index === places.length - 1}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D8E8EF] text-[#276583] disabled:opacity-35"
                        aria-label={`Move ${place.name} down`}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void togglePublication(place)}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D8E8EF] text-[#276583]"
                        aria-label={`${place.is_published ? "Hide" : "Publish"} ${place.name}`}
                      >
                        {place.is_published ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => editPlace(place)}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D8E8EF] text-[#276583]"
                        aria-label={`Edit ${place.name}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deletePlace(place)}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-red-100 text-red-500"
                        aria-label={`Delete ${place.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
        </section>
      </div>
    </main>
  );
}
