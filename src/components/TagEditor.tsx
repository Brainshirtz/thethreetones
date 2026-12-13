import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tag } from "lucide-react";

export function TagEditor({ tags, onSave }: { tags: string[]; onSave: (raw: string) => void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(tags.join(", "));
  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) setValue(tags.join(", ")); }}>
      <PopoverTrigger asChild>
        <Button size="sm" variant="ghost" aria-label="Labels bewerken"><Tag className="mr-1 h-4 w-4" />Labels</Button>
      </PopoverTrigger>
      <PopoverContent className="w-80">
        <Label htmlFor="tag-input">Eigen labels (kommagescheiden)</Label>
        <p className="mt-1 text-xs text-muted-foreground">Bijvoorbeeld: jaren 80, request, zomer.</p>
        <Input id="tag-input" className="mt-2" maxLength={200} value={value} onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { onSave(value); setOpen(false); } }} />
        <Button size="sm" className="mt-3 w-full" onClick={() => { onSave(value); setOpen(false); }}>Opslaan</Button>
      </PopoverContent>
    </Popover>
  );
}
