'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Image as ImageIcon, Loader2, Video } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import SpotLine from '@/components/line/SpotLine';
import { SpotSubmission } from '@/types';

interface Step4ReviewProps {
  formData: SpotSubmission;
  onBack: () => void;
  onSubmit: () => Promise<void>;
  isSubmitting?: boolean;
  disabled?: boolean;
}

export default function Step4Review({
  formData,
  onBack,
  onSubmit,
  isSubmitting = false,
  disabled = false,
}: Step4ReviewProps) {
  const router = useRouter();
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async () => {
    try {
      await onSubmit();
    } catch {
      // The wizard has already said what went wrong. Stay on this step so the
      // spot can be fixed and sent again, rather than claiming success.
      return;
    }
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div role="status">
        <SpotLine obstacles={formData.obstacles} labels draw className="-mx-4 sm:mx-0" />
        <h2 className="type-poster mt-8 text-[clamp(1.75rem,5vw,2.75rem)] leading-tight">
          {formData.name} is in
        </h2>
        <p className="mt-2 max-w-prose text-base text-muted">
          We check every spot by hand. Once it&apos;s approved, it goes on the map for everyone. You
          can follow it under My submissions.
        </p>
        <Button size="lg" onClick={() => router.push('/explore')} className="mt-6">
          Back to the map
        </Button>
      </div>
    );
  }

  const details: [string, string][] = [
    ['How to find it', formData.howToFind],
    ['Description', formData.description],
    ['Surface', formData.surface],
    ['Shelter', formData.shelter],
    ['Best time', formData.bestTime],
    ['Security', [formData.securityLevel, formData.securityNote].filter(Boolean).join('. ')],
    [
      'Location',
      `${formData.approximateLocation ? 'Shown approximately' : 'Shown exactly'} (${formData.lat.toFixed(5)}, ${formData.lng.toFixed(5)})`,
    ],
  ];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="type-poster break-words text-[clamp(1.75rem,5vw,2.75rem)] leading-tight">
          {formData.name}
        </h2>
        <p className="mt-1 text-base text-muted">{formData.area}</p>
      </div>

      <SpotLine obstacles={formData.obstacles} labels className="-mx-4 sm:mx-0" />

      <dl className="divide-y border-y">
        {details.map(([term, value]) => (
          <div key={term} className="grid gap-x-6 gap-y-0.5 py-3.5 sm:grid-cols-[160px_1fr]">
            <dt className="text-[15px] text-muted">{term}</dt>
            <dd className="min-w-0 break-words text-[15px] font-medium">{value}</dd>
          </div>
        ))}
        {formData.customObstacle && (
          <div className="grid gap-x-6 gap-y-0.5 py-3.5 sm:grid-cols-[160px_1fr]">
            <dt className="text-[15px] text-muted">Also has</dt>
            <dd className="text-[15px] font-medium">{formData.customObstacle}</dd>
          </div>
        )}
      </dl>

      <div>
        <p className="flex justify-between gap-4 text-[15px]">
          <span className="font-semibold">Photos and video</span>
          <span className="text-muted">{formData.totalDataMB.toFixed(2)} MB to send</span>
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {formData.files.map((file, index) => (
            <div
              key={`${file.name}-${index}`}
              className="aspect-square overflow-hidden rounded-[20px] bg-secondary"
            >
              {file.thumbnail ? (
                <Image
                  src={file.thumbnail}
                  alt={file.name || 'Uploaded proof'}
                  width={320}
                  height={320}
                  unoptimized
                  className="h-full w-full object-cover"
                />
              ) : (
                // Some phones give no poster frame for a video.
                <span className="flex h-full items-center justify-center text-muted">
                  {file.type === 'video' ? (
                    <Video className="h-8 w-8" aria-label="Video" />
                  ) : (
                    <ImageIcon className="h-8 w-8" aria-label="Photo" />
                  )}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between pt-2">
        <Button variant="ghost" onClick={onBack} disabled={disabled || isSubmitting}>
          Back
        </Button>
        <Button size="lg" onClick={handleSubmit} disabled={disabled || isSubmitting}>
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {isSubmitting ? 'Sending…' : 'Send for review'}
        </Button>
      </div>
    </div>
  );
}
