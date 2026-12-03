"use client";

import { Plus, X } from "lucide-react";
import { useFieldArray, type UseFormReturn } from "react-hook-form";
import { ImageUpload } from "@/components/image-upload";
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
import { Textarea } from "@/components/ui/textarea";
import { SOCIAL_PLATFORMS, SOCIAL_RULES, type SocialPlatform } from "@/lib/bio";
import { LIMITS } from "@/lib/constants";
import type { BioFormValues } from "./form-values";

/** Who the page is about: name, picture and bio. */
export function ProfileCard({ form }: { form: UseFormReturn<BioFormValues> }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-xl">Profile</CardTitle>
        <CardDescription>The top of your page.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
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
        <FormField
          control={form.control}
          name="bio"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Bio</FormLabel>
              <FormControl>
                <Textarea rows={3} placeholder="A line or two about you" {...field} />
              </FormControl>
              <FormDescription>
                {[...field.value].length}/{LIMITS.bioTextMax}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="avatar"
          render={({ field }) => (
            <FormItem>
              <ImageUpload purpose="avatar" label="Picture" value={field.value} onChange={field.onChange} />
              <FormMessage />
            </FormItem>
          )}
        />
        {form.watch("avatar") ? null : (
          <FormField
            control={form.control}
            name="avatarUrl"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Or a link to a picture (optional)</FormLabel>
                <FormControl>
                  <Input type="url" placeholder="https://…/me.jpg" autoComplete="off" {...field} />
                </FormControl>
                <FormDescription>
                  Whoever runs that site can see who opens your page. An upload avoids that.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
      </CardContent>
    </Card>
  );
}

function placeholderOf(platform: SocialPlatform): string {
  const rule = SOCIAL_RULES[platform];
  return rule.placeholder ?? (rule.fromHandle ? "@handle or https://…" : "https://…");
}

export function SocialsCard({ form }: { form: UseFormReturn<BioFormValues> }) {
  const rows = useFieldArray({ control: form.control, name: "socials" });
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-xl">Social links</CardTitle>
        <CardDescription>
          Shown as round icons. Use a profile link, or just a handle for most networks.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.fields.map((row, index) => (
          <div key={row.id} className="flex items-start gap-2">
            <FormField
              control={form.control}
              name={`socials.${index}.platform`}
              render={({ field }) => (
                <FormItem className="w-32 shrink-0 sm:w-40">
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full" aria-label={`Network for link ${index + 1}`}>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {SOCIAL_PLATFORMS.map((platform) => (
                        <SelectItem key={platform} value={platform}>
                          {SOCIAL_RULES[platform].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name={`socials.${index}.value`}
              render={({ field }) => (
                <FormItem className="min-w-0 flex-1">
                  <FormControl>
                    <Input
                      aria-label={`Link ${index + 1}`}
                      placeholder={placeholderOf(form.watch(`socials.${index}.platform`))}
                      autoComplete="off"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => rows.remove(index)}
              aria-label={`Remove link ${index + 1}`}
            >
              <X className="size-4" aria-hidden />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={rows.fields.length >= LIMITS.bioSocialsMax}
          onClick={() => rows.append({ platform: "instagram", value: "" })}
        >
          <Plus className="size-4" aria-hidden /> Add a social link
        </Button>
      </CardContent>
    </Card>
  );
}
