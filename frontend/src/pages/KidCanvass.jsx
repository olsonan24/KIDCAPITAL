import { errorText } from "@/lib/connection";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useMapsLibrary } from "@vis.gl/react-google-maps";
import { http } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { KidCapitalLogo } from "@/components/KidCapitalLogo";
import { ArrowLeft, DoorOpen, Plus, Check, MapPin } from "lucide-react";

export default function KidCanvass() {
  const nav = useNavigate();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [coords, setCoords] = useState(null);
  const [route, setRoute] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const places = useMapsLibrary("places");
  const inputRef = useRef(null);

  // Attach Google Places Autocomplete
  useEffect(() => {
    if (!places || !inputRef.current) return;
    const ac = new places.Autocomplete(inputRef.current, {
      fields: ["formatted_address", "geometry", "name"],
      types: ["address"],
    });
    const listener = ac.addListener("place_changed", () => {
      const place = ac.getPlace();
      if (place.formatted_address) setAddress(place.formatted_address);
      if (place.geometry?.location) {
        setCoords({
          lat: place.geometry.location.lat(),
          lng: place.geometry.location.lng(),
        });
      }
    });
    return () => listener.remove();
  }, [places]);

  const loadRoute = async () => {
    try {
      const { data } = await http.get("/routes/today");
      setRoute(data);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    loadRoute();
  }, []);

  const addLead = async (e) => {
    e.preventDefault();
    if (!name.trim() || !address.trim()) {
      toast.error("Fill in name and address");
      return;
    }
    setSubmitting(true);
    try {
      await http.post("/canvass/lead", {
        neighbor_name: name.trim(),
        address: address.trim(),
        notes: notes.trim() || null,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
      });
      toast.success("Job added. Record money when paid.");
      setName("");
      setAddress("");
      setNotes("");
      setCoords(null);
      await loadRoute();
    } catch (err) {
      toast.error(errorText(err, "Couldn't add"));
    } finally {
      setSubmitting(false);
    }
  };

  const stops = route?.stops || [];

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-rose-50 via-white to-sky-50 pb-10">
      <div className="blob left-[-80px] top-[200px] h-[280px] w-[280px] bg-rose-300" />
      <div className="blob right-[-60px] top-[500px] h-[220px] w-[220px] bg-sky-300" />

      <div className="relative mx-auto max-w-md px-4 pt-6">
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => nav("/dashboard/kid")}
            className="rounded-full"
            data-testid="canvass-back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <KidCapitalLogo size={36} />
          <div className="w-10" />
        </div>

        <div className="mt-6 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-rose-400 shadow-[6px_6px_0_0_rgba(251,113,133,0.35)]">
            <DoorOpen className="h-10 w-10 text-white" strokeWidth={2.5} />
          </div>
          <h1 className="mt-5 font-play text-4xl font-black tracking-tight text-slate-900">
            Agreed jobs
          </h1>
          <p className="mt-1 font-play text-sm text-slate-500">
            Only add a job agreed on by both adults.
          </p>
        </div>

        <div className="kid-card kid-card-coral mt-6 p-6">
          <form onSubmit={addLead} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="n" className="font-play">
                Neighbor's name
              </Label>
              <Input
                id="n"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mrs. Johnson"
                className="h-12 rounded-2xl border-2 border-slate-200 text-base font-play"
                data-testid="canvass-name"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="a" className="font-play">
                Address
              </Label>
              <Input
                id="a"
                ref={inputRef}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="123 Main St"
                className="h-12 rounded-2xl border-2 border-slate-200 text-base font-play"
                data-testid="canvass-address"
              />
              {!places && (
                <p className="text-[11px] text-slate-400">
                  Type the address with your grown-up.
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="no" className="font-play">
                Notes (optional)
              </Label>
              <Textarea
                id="no"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Bins are by the side gate"
                className="min-h-[70px] rounded-2xl border-2 border-slate-200 font-play"
                data-testid="canvass-notes"
              />
            </div>
            <Button
              type="submit"
              disabled={submitting}
              className="h-14 w-full rounded-full bg-rose-500 font-play text-lg font-bold text-white shadow-[0_6px_0_0_rgba(225,29,72,0.7)] hover:bg-rose-600 active:translate-y-1 active:shadow-[0_2px_0_0_rgba(225,29,72,0.7)]"
              data-testid="canvass-submit"
            >
              <Plus className="mr-2 h-5 w-5" />
              {submitting ? "Adding…" : "Add agreed job"}
            </Button>
          </form>
        </div>

        {/* Leads today */}
        <div className="mt-8">
          <div className="mb-3 flex items-center justify-between">
            <div className="font-play text-lg font-bold text-slate-900">
              Today's leads
            </div>
            <div className="font-play text-xs font-bold text-slate-400">
              {stops.length} signed up
            </div>
          </div>
          {stops.length === 0 ? (
            <div className="kid-card p-6 text-center">
              <p className="font-play text-sm text-slate-500">
                No jobs yet. Plan one with your grown-up.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {stops.map((s, i) => (
                <div
                  key={s.subscription_id}
                  className="kid-card flex items-center gap-3 p-3"
                  data-testid={`lead-${s.subscription_id}`}
                >
                  <div
                    className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl font-play text-sm font-black ${
                      s.completed
                        ? "bg-emerald-400 text-white"
                        : "bg-rose-100 text-rose-600"
                    }`}
                  >
                    {s.completed ? <Check className="h-4 w-4" /> : i + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-play text-sm font-bold text-slate-900">
                      {s.neighbor_name}
                    </div>
                    <div className="flex items-center gap-1 text-[11px] text-slate-500">
                      <MapPin className="h-3 w-3" />
                      <span className="truncate">{s.address}</span>
                    </div>
                  </div>
                  <div className="font-play text-sm font-bold text-emerald-600">
                    Price ${s.weekly_price.toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {stops.length > 0 && (
          <div className="mt-8 flex flex-col gap-3">
            <Button
              onClick={() => nav("/kid/route")}
              className="h-14 rounded-full bg-sky-500 font-play text-base font-bold text-white shadow-[0_6px_0_0_rgba(14,165,233,0.7)] hover:bg-sky-600"
              data-testid="canvass-to-route"
            >
              <MapPin className="mr-2 h-5 w-5" />
              Plan the route →
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
