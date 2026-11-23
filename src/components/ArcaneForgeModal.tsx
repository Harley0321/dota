import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  ImagePlus,
  Loader2,
  Sparkles,
  Upload,
  Wand2,
  WifiOff,
  X,
} from 'lucide-react';
import { HERO_LIST } from '../game/data';
import type { ForgedImage, HeroId } from '../game/types';
import { useOnlineStatus } from '../hooks/usePWA';

type ForgeMode = 'create_edit' | 'high_quality';
type ImageSizeOption = '1K' | '2K' | '4K';
type AspectOption = '1:1' | '16:9' | '4:3' | '3:4' | '9:16';

interface ArcaneForgeModalProps {
  open: boolean;
  customPortraits: Partial<Record<HeroId, string>>;
  onEquipPortrait: (heroId: HeroId, dataUrl: string) => void;
  onClose: () => void;
}

const PRESET_PROMPTS: Record<ForgeMode, string[]> = {
  create_edit: [
    'Transform this hero armor into molten obsidian gold with blazing crimson runes, painterly dark fantasy game portrait.',
    'Add glowing cyan frost crystals and winter storm aura around the hero, dark slate backdrop, sharp stylized game art.',
    'Painted fantasy relic sword resting on an ancient mossy altar, emerald radiant glow, crisp game item icon.',
  ],
  high_quality: [
    'Ultra-detailed dark fantasy splash art of Sven, the Rogue Knight defending a glowing Radiant stone bridge at dusk, dramatic rim lighting.',
    'High-detail painterly portrait of Lina, the Slayer conjuring twin solar firestorms, obsidian slate backdrop.',
    'Epic isometric fortress lane with ancient stone towers and radiant energy shrine, dramatic twilight atmosphere.',
  ],
};

async function imageUrlToDataUrl(url: string): Promise<string> {
  if (url.startsWith('data:')) return url;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not load hero portrait for editing.'));
    img.src = url;
  });
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || 512;
  canvas.height = img.naturalHeight || 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.drawImage(img, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.92);
}

export const ArcaneForgeModal: React.FC<ArcaneForgeModalProps> = ({
  open,
  customPortraits,
  onEquipPortrait,
  onClose,
}) => {
  const [mode, setMode] = useState<ForgeMode>('create_edit');
  const [prompt, setPrompt] = useState(
    'Sven, the Rogue Knight hero portrait with horned azure helm and glowing Radiant rune greatsword, painterly dark fantasy game art',
  );
  const [imageSize, setImageSize] = useState<ImageSizeOption>('1K');
  const [aspectRatio, setAspectRatio] = useState<AspectOption>('1:1');
  const [sourceImageDataUrl, setSourceImageDataUrl] = useState<string | null>(null);
  const [sourceLabel, setSourceLabel] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gallery, setGallery] = useState<ForgedImage[]>([]);
  const [activeImage, setActiveImage] = useState<ForgedImage | null>(null);
  const [equippedNotice, setEquippedNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isOnline = useOnlineStatus();

  if (!open) return null;

  const activeModel =
    mode === 'create_edit' ? 'gemini-nano-banana-2.1' : 'gemini-3-pro-image-preview';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSourceImageDataUrl(reader.result);
        setSourceLabel(file.name);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLoadHeroPortrait = async (heroId: HeroId, heroName: string, src: string) => {
    try {
      setError(null);
      const dataUrl = await imageUrlToDataUrl(customPortraits[heroId] ?? src);
      setSourceImageDataUrl(dataUrl);
      setSourceLabel(`${heroName} Portrait`);
      setMode('create_edit');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load portrait.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      setError('Arcane Forge AI image generation requires an internet connection. Offline gameplay remains fully available.');
      return;
    }
    if (!prompt.trim()) {
      setError('Enter a text prompt before forging an image.');
      return;
    }

    setLoading(true);
    setError(null);
    setEquippedNotice(null);

    try {
      const response = await fetch('/api/images/forge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          model: activeModel,
          imageSize,
          aspectRatio,
          sourceImageDataUrl: mode === 'create_edit' ? sourceImageDataUrl : null,
        }),
      });

      const payload = (await response.json()) as {
        imageDataUrl?: string;
        error?: string;
        model?: 'gemini-nano-banana-2.1' | 'gemini-3-pro-image-preview';
        imageSize?: ImageSizeOption;
        aspectRatio?: AspectOption;
      };

      if (!response.ok || !payload.imageDataUrl) {
        throw new Error(payload.error || 'Image generation failed.');
      }

      const forged: ForgedImage = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        imageDataUrl: payload.imageDataUrl,
        prompt: prompt.trim(),
        model: payload.model ?? activeModel,
        imageSize: payload.imageSize ?? imageSize,
        aspectRatio: payload.aspectRatio ?? aspectRatio,
        createdAt: Date.now(),
      };

      setGallery((prev) => [forged, ...prev]);
      setActiveImage(forged);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleEquip = (heroId: HeroId, heroName: string) => {
    if (!activeImage) return;
    onEquipPortrait(heroId, activeImage.imageDataUrl);
    setEquippedNotice(`Equipped on ${heroName}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="arcane-forge-title"
    >
      <div className="animate-modal-in flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-amber-500/40 bg-[#0f1522]/96 text-slate-100 shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-amber-400 shrink-0" aria-hidden="true" />
            <h2 id="arcane-forge-title" className="font-display text-xl font-bold text-slate-50">
              Arcane Forge Studio
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Arcane Forge"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
          {/* Left Controls Column */}
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-4 border-b border-slate-800 p-5 lg:col-span-6 lg:border-b-0 lg:border-r"
          >
            {!isOnline && (
              <div
                role="status"
                data-testid="forge-offline-notice"
                className="flex items-start gap-2.5 rounded-lg border border-amber-400/50 bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-200"
              >
                <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                <span>
                  You are currently offline. Tower defense battles run fully offline, while AI artwork forging needs an internet connection.
                </span>
              </div>
            )}
            {/* Segmented Mode Control */}
            <div>
              <span className="block text-xs font-semibold text-slate-400 mb-1.5">
                Forge Mode & Model
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#080b12] p-1 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setMode('create_edit')}
                  className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'create_edit'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Create & Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('high_quality')}
                  className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'high_quality'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>High-Quality Pro</span>
                </button>
              </div>
              <div className="mt-1.5 text-xs text-slate-400">
                Model <span aria-hidden="true">·</span>{' '}
                <span className="font-mono-num text-amber-300">{activeModel}</span>
              </div>
            </div>

            {/* Image Size (1K, 2K, 4K) & Aspect Ratio */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="block text-xs font-semibold text-slate-400 mb-1.5">
                  Image Size
                </span>
                <div
                  className="grid grid-cols-3 gap-1 rounded-lg bg-[#080b12] p-1 border border-slate-800"
                  role="group"
                  aria-label="Image size selector"
                >
                  {(['1K', '2K', '4K'] as ImageSizeOption[]).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setImageSize(sz)}
                      className={`rounded py-1.5 font-mono-num text-xs font-bold transition-colors cursor-pointer ${
                        imageSize === sz
                          ? 'bg-slate-200 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="forge-aspect-select"
                  className="block text-xs font-semibold text-slate-400 mb-1.5"
                >
                  Aspect Ratio
                </label>
                <select
                  id="forge-aspect-select"
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as AspectOption)}
                  className="w-full rounded-lg border border-slate-800 bg-[#080b12] px-3 py-2 text-xs font-semibold text-slate-100 focus:border-amber-400 focus:outline-none"
                >
                  <option value="1:1">1:1 (Hero Portrait)</option>
                  <option value="16:9">16:9 (Widescreen Splash)</option>
                  <option value="4:3">4:3 (Battle Card)</option>
                  <option value="3:4">3:4 (Poster)</option>
                  <option value="9:16">9:16 (Mobile Wallpaper)</option>
                </select>
              </div>
            </div>

            {/* Reference Image Input for Create & Edit Mode */}
            {mode === 'create_edit' && (
              <div className="rounded-lg border border-slate-800 bg-[#080b12] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-300">
                    Reference Image (Optional for Editing)
                  </span>
                  {sourceImageDataUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setSourceImageDataUrl(null);
                        setSourceLabel(null);
                      }}
                      className="text-xs font-medium text-red-300 hover:text-red-200 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-400/60 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Upload Image</span>
                  </button>

                  {HERO_LIST.slice(0, 10).map((hero) => (
                    <button
                      key={hero.id}
                      type="button"
                      onClick={() =>
                        handleLoadHeroPortrait(hero.id, hero.name, hero.portraitSrc)
                      }
                      className="rounded border border-slate-800 bg-slate-900/90 px-2 py-1.5 text-[11px] font-medium text-slate-300 hover:border-amber-400/50 hover:text-white cursor-pointer"
                    >
                      Edit {hero.name}
                    </button>
                  ))}

                  <select
                    aria-label="Edit any Dota 2 hero portrait"
                    value=""
                    onChange={(e) => {
                      const picked = HERO_LIST.find((h) => h.id === e.target.value);
                      if (picked?.portraitSrc) {
                        void handleLoadHeroPortrait(picked.id, picked.name, picked.portraitSrc);
                      }
                    }}
                    className="rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-medium text-slate-200 focus:border-amber-400 focus:outline-none cursor-pointer"
                  >
                    <option value="">Edit any hero ({HERO_LIST.length})...</option>
                    {HERO_LIST.map((hero) => (
                      <option key={hero.id} value={hero.id}>
                        {hero.name}
                      </option>
                    ))}
                  </select>
                </div>

                {sourceImageDataUrl && (
                  <div className="mt-2.5 flex items-center gap-2.5">
                    <img
                      src={sourceImageDataUrl}
                      alt={sourceLabel ?? 'Reference image'}
                      className="h-12 w-12 rounded border border-amber-400/50 object-cover"
                    />
                    <span className="truncate text-xs text-slate-300">
                      Editing: {sourceLabel ?? 'Uploaded image'}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Prompt Box */}
            <div>
              <label
                htmlFor="forge-prompt-input"
                className="block text-xs font-semibold text-slate-400 mb-1.5"
              >
                Prompt
              </label>
              <textarea
                id="forge-prompt-input"
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe the hero skin, edit, or battlefield artwork..."
                className="w-full rounded-lg border border-slate-800 bg-[#080b12] p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PRESET_PROMPTS[mode].map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPrompt(preset)}
                    className="rounded border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:border-slate-600 hover:text-white cursor-pointer text-left"
                  >
                    Preset {idx + 1}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-500/40 bg-red-950/50 px-3.5 py-2.5 text-xs leading-relaxed text-red-200"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Forging Artwork...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {mode === 'create_edit' && sourceImageDataUrl
                      ? 'Edit Image'
                      : `Generate ${imageSize} Image`}
                  </span>
                </>
              )}
            </button>
          </form>

          {/* Right Preview & Gallery Column */}
          <div className="flex flex-col justify-between gap-4 p-5 lg:col-span-6 bg-[#0a0f18]">
            {activeImage ? (
              <div className="flex flex-col gap-3">
                <div className="relative overflow-hidden rounded-lg border border-slate-800 bg-[#06090f] flex items-center justify-center min-h-[260px] max-h-[360px]">
                  <img
                    src={activeImage.imageDataUrl}
                    alt={activeImage.prompt}
                    className="max-h-[350px] w-auto object-contain"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <div>
                    <span className="font-mono-num text-amber-300">
                      {activeImage.model}
                    </span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-mono-num">{activeImage.imageSize}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-mono-num">{activeImage.aspectRatio}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('create_edit');
                        setSourceImageDataUrl(activeImage.imageDataUrl);
                        setSourceLabel('Forged Artwork');
                      }}
                      className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:border-amber-400/60 cursor-pointer"
                    >
                      Edit This
                    </button>
                    <a
                      href={activeImage.imageDataUrl}
                      download={`dota-defense-${activeImage.imageSize}.png`}
                      className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:border-amber-400/60"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Save</span>
                    </a>
                  </div>
                </div>

                {/* Equip Generated Artwork onto Playable Hero */}
                <div className="rounded-lg border border-slate-800 bg-[#0e1420] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">
                      Equip as In-Game Hero Portrait
                    </span>
                    {equippedNotice && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        {equippedNotice}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 grid max-h-36 overflow-y-auto grid-cols-2 sm:grid-cols-4 gap-1.5 pr-1">
                    {HERO_LIST.map((hero) => (
                      <button
                        key={hero.id}
                        type="button"
                        onClick={() => handleEquip(hero.id, hero.name)}
                        className="rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-400/60 cursor-pointer truncate"
                      >
                        {hero.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 bg-[#080c14] p-8 text-center">
                <Sparkles className="h-8 w-8 text-amber-400/70 mb-3" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-200">
                  Forge Custom Hero Skins & Citadel Art
                </p>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-400">
                  Use Create & Edit (gemini-nano-banana-2.1) to paint or remix hero portraits,
                  or switch to High-Quality Pro (gemini-3-pro-image-preview) for 1K, 2K, or 4K artwork.
                </p>
              </div>
            )}

            {gallery.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pt-1">
                {gallery.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveImage(item)}
                    className={`h-14 w-14 shrink-0 overflow-hidden rounded border cursor-pointer ${
                      activeImage?.id === item.id
                        ? 'border-amber-400'
                        : 'border-slate-700 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={item.imageDataUrl}
                      alt={item.prompt}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
