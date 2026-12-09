import * as React from 'react';
import { Check, ChevronsUpDown, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';

export interface SearchableSelectOption<T = unknown> {
  value: string;
  label: string;
  description?: string;
  raw?: T;
}

export interface SearchableSelectProps<T = unknown> {
  id?: string;
  options: SearchableSelectOption<T>[];
  value: string | null | undefined;
  onChange: (value: string, option?: SearchableSelectOption<T>) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  clearable?: boolean;
  className?: string;
  error?: boolean;
}

export function SearchableSelect<T = unknown>({
  id,
  options,
  value,
  onChange,
  placeholder = 'Chọn...',
  searchPlaceholder = 'Tìm kiếm...',
  emptyText = 'Không tìm thấy kết quả.',
  disabled = false,
  clearable = false,
  className,
  error = false,
}: SearchableSelectProps<T>) {
  const [open, setOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const selected = React.useMemo(
    () => options.find((o) => o.value === (value ?? '')),
    [options, value],
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className="flex min-w-0 gap-1">
        <PopoverTrigger asChild>
          <Button
            ref={triggerRef}
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-invalid={error || undefined}
            disabled={disabled}
            className={cn(
              'min-w-0 flex-1 justify-between font-normal bg-card h-9 px-3',
              !selected && 'text-muted-foreground',
              error && 'border-destructive',
              className,
            )}
          >
            <span className="truncate">{selected ? selected.label : placeholder}</span>
            <ChevronsUpDown className="size-4 shrink-0 opacity-50" aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        {clearable && selected && !disabled && (
          <Button type="button" variant="outline" size="icon" aria-label="Xóa lựa chọn" onClick={() => {
            onChange('', undefined);
            triggerRef.current?.focus();
          }}>
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
      <PopoverContent
        container={triggerRef.current?.closest<HTMLElement>('[role="dialog"]')}
        className="w-[var(--radix-popover-trigger-width)] min-w-[240px] p-0"
        align="start"
      >
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((opt) => (
                <CommandItem
                  key={opt.value}
                  value={`${opt.label} ${opt.description || ''} ${opt.value}`}
                  onSelect={() => {
                    onChange(opt.value, opt);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      'mr-2 size-4',
                      selected?.value === opt.value ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="truncate">{opt.label}</span>
                    {opt.description && (
                      <span className="text-xs text-muted-foreground truncate">
                        {opt.description}
                      </span>
                    )}
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export default SearchableSelect;
