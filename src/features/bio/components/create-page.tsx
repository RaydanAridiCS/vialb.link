"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { BioPhone } from "@/features/showcase/phone";
import { actionMessage } from "@/lib/action-error";
import { normalizeHandle } from "@/lib/bio";
import { BIO_LOOKS, type BioLookPreset } from "@/lib/bio-looks";
import type { BioProfileDto, HandleCheck } from "@/server/services/bio.service";
import { saveBioProfileAction } from "../actions";
import { examplePage } from "../preview-page";
import { saveBioProfileSchema } from "../schemas";
import { HandleField } from "./handle-field";
import { LookPicker } from "./look-picker";

const createSchema = saveBioProfileSchema.pick({ handle: true, displayName: true });
type CreateValues = z.input<typeof createSchema>;

/** The first step: an address, a name and a look. Everything else comes after, with the page already there. */
export function CreatePage({
  siteUrl,
  suggestion,
  suggestionCheck,
  onCreated,
}: {
  siteUrl: string;
  suggestion: CreateValues;
  suggestionCheck?: HandleCheck;
  onCreated: (profile: BioProfileDto) => void;
}) {
  const form = useForm<CreateValues>({ resolver: zodResolver(createSchema), defaultValues: suggestion });
  const [look, setLook] = useState<BioLookPreset>(BIO_LOOKS[0]);
  const [handle, displayName] = useWatch({ control: form.control, name: ["handle", "displayName"] });
  const create = useAction(saveBioProfileAction, {
    onSuccess: ({ data }) => {
      if (!data) return;
      toast.success("Page created. Only you can see it until you publish it.");
      onCreated(data.profile);
    },
    onError: ({ error }) => {
      toast.error(actionMessage(error, "Could not create the page"));
      const { field, message } = error.serverError ?? {};
      if (message && (field === "handle" || field === "displayName")) {
        form.setError(field, { message }, { shouldFocus: true });
      }
    },
  });

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <Card className="self-start">
        <CardHeader>
          <CardTitle>Create your page</CardTitle>
          <CardDescription>
            Pick the address you will share. You can change it later, and nobody sees the page until you
            publish it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form
              className="space-y-5"
              noValidate
              onSubmit={form.handleSubmit((values) =>
                create.execute({
                  ...values,
                  bio: "",
                  avatarUrl: "",
                  theme: look.theme,
                  style: look.style,
                  socials: [],
                  showBadge: true,
                }),
              )}
            >
              <HandleField
                control={form.control}
                siteUrl={siteUrl}
                initial={suggestionCheck && { handle: suggestion.handle, check: suggestionCheck }}
              />
              <FormField
                control={form.control}
                name="displayName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Alice Example" autoComplete="off" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <LookPicker legend="Look" theme={look.theme} style={look.style} onPick={setLook} />
              <Button type="submit" disabled={create.isPending} data-testid="bio-create">
                {create.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                Create page
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
      <aside
        aria-label="Preview"
        className="relative isolate flex justify-center overflow-hidden rounded-xl bg-stage px-6 py-9 max-lg:hidden lg:self-start"
      >
        <span
          aria-hidden
          className="absolute inset-y-0 left-1/2 -z-10 w-28 -translate-x-1/2 -skew-x-[21.8deg] bg-stage-band"
        />
        <BioPhone
          width={262}
          page={examplePage({
            handle: normalizeHandle(handle),
            displayName: displayName.trim(),
            theme: look.theme,
            style: look.style,
          })}
        />
      </aside>
    </div>
  );
}
