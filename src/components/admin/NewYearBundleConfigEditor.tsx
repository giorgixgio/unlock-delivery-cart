import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

async function toWebp(file: File, width?: number, quality = 0.86) {
  const bitmap = await createImageBitmap(file);
  const scale = width ? width / bitmap.width : Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("WebP conversion failed")), "image/webp", quality));
}

export default function NewYearBundleConfigEditor({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const upload = async (file: File) => {
    setUploading(true);
    setError("");
    try {
      const [blob, mobile, desktop] = await Promise.all([toWebp(file), toWebp(file, 400, 0.8), toWebp(file, 800, 0.82)]);
      const basePath = `landing/3-nivti-29/hero-${Date.now()}`;
      const uploads = [
        { path: `${basePath}.webp`, blob },
        { path: `${basePath}_400x.webp`, blob: mobile },
        { path: `${basePath}_800x.webp`, blob: desktop },
      ];
      await Promise.all(uploads.map(async ({ path, blob }) => {
        const { error: uploadError } = await supabase.storage.from("product-images").upload(path, blob, {
          contentType: "image/webp",
          cacheControl: "31536000, immutable",
          upsert: false,
        });
        if (uploadError) throw uploadError;
      }));
      onChange(supabase.storage.from("product-images").getPublicUrl(`${basePath}.webp`).data.publicUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-3">
    <div>
      <h3 className="font-bold">New Year 3-product bundle</h3>
      <p className="text-xs text-muted-foreground">The first gallery image. Until set, the page uses the three product photos.</p>
    </div>
    {value && <img src={value} alt="Bundle hero preview" className="h-40 w-full rounded-xl object-cover" />}
    <div>
      <Label htmlFor="new-year-bundle-hero">Hero image upload (saved as WebP)</Label>
      <Input id="new-year-bundle-hero" type="file" accept="image/*" disabled={uploading} onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); }} />
    </div>
    <Input aria-label="Bundle hero image URL" value={value} onChange={(event) => onChange(event.target.value)} placeholder="or paste an image URL" />
    {uploading && <p className="text-sm text-muted-foreground">Uploading…</p>}
    {error && <p className="text-sm text-destructive">{error}</p>}
  </div>;
}
