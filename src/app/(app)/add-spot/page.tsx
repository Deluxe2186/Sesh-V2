'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import AddSpotWizard from '@/components/add-spot/AddSpotWizard';
import MySubmissions from '@/components/add-spot/MySubmissions';

export default function AddSpotPage() {
  const [activeTab, setActiveTab] = useState<string>('add');
  const searchParams = useSearchParams();
  const draftId = searchParams.get('draft');

  // Edit on a submission pushes ?draft=... while we are already on this page,
  // so without this the wizard loads the draft behind the submissions tab and
  // the button looks dead.
  useEffect(() => {
    if (draftId) setActiveTab('add');
  }, [draftId]);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="type-poster text-[clamp(2.25rem,7vw,4.5rem)] leading-[0.95]">Add a spot</h1>
      <p className="mt-3 text-base text-muted">
        Know somewhere that isn&apos;t on the map? Send it in and we check it before it goes live.
      </p>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-8 w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="add">
            New spot
          </TabsTrigger>
          <TabsTrigger value="submissions">
            My submissions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="add" className="mt-8">
          <AddSpotWizard />
        </TabsContent>

        <TabsContent value="submissions" className="mt-8">
          <MySubmissions onEditDraft={() => setActiveTab('add')} />
        </TabsContent>
      </Tabs>
    </div>
  );
}