"use client";

import { Trash2 } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { BioBlockDto } from "@/server/services/bio.service";
import type { BioFormValues } from "./form-values";
import { HandleField } from "./handle-field";

const SHOW_PAGE = "page";

export function SettingsFields({
  form,
  siteUrl,
  handle,
  blocks,
}: {
  form: UseFormReturn<BioFormValues>;
  siteUrl: string;
  handle: string;
  blocks: BioBlockDto[];
}) {
  const links = blocks.filter((block) => block.kind === "link");
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="font-display text-xl">Send everyone to one link</CardTitle>
          <CardDescription>
            For a launch or a live show: your address opens that link right away, until you turn it off here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FormField
            control={form.control}
            name="redirectBlockId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Visitors of your page see</FormLabel>
                <Select
                  value={links.some((block) => block.id === field.value) ? (field.value ?? "") : SHOW_PAGE}
                  onValueChange={(value) => field.onChange(value === SHOW_PAGE ? null : value)}
                >
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value={SHOW_PAGE}>The page itself</SelectItem>
                    {links.map((block) => (
                      <SelectItem key={block.id} value={block.id}>
                        {block.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormDescription>
                  {links.length === 0
                    ? "Add a link to your page first."
                    : "If that link is hidden, expired or disabled, the page shows again. Search engines always see the page."}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-xl">Search and sharing</CardTitle>
          <CardDescription>
            What search results and shared links say. Leave it empty to use your name and bio.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <FormField
            control={form.control}
            name="seoTitle"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Title</FormLabel>
                <FormControl>
                  <Input autoComplete="off" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="seoDescription"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Description</FormLabel>
                <FormControl>
                  <Textarea rows={2} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="noindex"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <FormLabel>Hide from search engines</FormLabel>
                  <FormDescription>People with the link can still open your page.</FormDescription>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />
        </CardContent>
      </Card>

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
    </>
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
