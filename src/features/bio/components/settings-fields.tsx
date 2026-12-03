"use client";

import { Trash2 } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FormControl, FormDescription, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import type { BioFormValues } from "./form-values";
import { HandleField } from "./handle-field";

export function SettingsFields({
  form,
  siteUrl,
  handle,
}: {
  form: UseFormReturn<BioFormValues>;
  siteUrl: string;
  handle: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-xl">Address and badge</CardTitle>
        <CardDescription>
          If you change the handle, the old address stops working and others can take it.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <HandleField control={form.control} siteUrl={siteUrl} current={handle} />
        <FormField
          control={form.control}
          name="showBadge"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <FormLabel>Show &ldquo;Powered by&rdquo; badge</FormLabel>
                <FormDescription>
                  A small credit at the bottom of your page. Totally optional.
                </FormDescription>
              </div>
              <FormControl>
                <Switch checked={field.value} onCheckedChange={field.onChange} />
              </FormControl>
            </FormItem>
          )}
        />
      </CardContent>
    </Card>
  );
}

export function DeletePageCard({ onDelete }: { onDelete: () => void }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-xl">Delete page</CardTitle>
        <CardDescription>
          Removes the page, everything on it and the short links behind its buttons.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          type="button"
          variant="outline"
          className="text-destructive hover:text-destructive"
          onClick={onDelete}
        >
          <Trash2 className="size-4" aria-hidden /> Delete page
        </Button>
      </CardContent>
    </Card>
  );
}
