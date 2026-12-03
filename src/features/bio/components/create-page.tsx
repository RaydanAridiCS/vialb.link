"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { actionMessage } from "@/lib/action-error";
import type { BioProfileDto, HandleCheck } from "@/server/services/bio.service";
import { saveBioProfileAction } from "../actions";
import { saveBioProfileSchema } from "../schemas";
import { HandleField } from "./handle-field";

const createSchema = saveBioProfileSchema.pick({ handle: true, displayName: true });
type CreateValues = z.input<typeof createSchema>;

/** The first step: an address and a name. Everything else comes after, with the page already there. */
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
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle className="font-display text-xl">Create your page</CardTitle>
        <CardDescription>
          Pick the address you will share. You can change it later, and nobody sees the page until you publish
          it.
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
                theme: "paper",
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
            <Button type="submit" disabled={create.isPending} data-testid="bio-create">
              {create.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              Create page
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
