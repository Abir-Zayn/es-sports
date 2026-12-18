import { useRef, useState, type ComponentRef } from 'react';
import type { TextInput } from 'react-native';

type Options = { value: number; min: number; max: number; onChange: (value: number) => void };

/** State for a whole number that can be stepped or typed. Spread `inputProps` on the TextInput. */
export function useTypedNumber({ value, min, max, onChange }: Options) {
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  // Null while the number is not being typed, so outside changes (groups moving the team count) show at once.
  const [text, setText] = useState<string | null>(null);

  const type = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    const capped = digits === '' ? '' : String(Math.min(max, Number(digits)));
    setText(capped);
    // Saved on every valid keystroke, so Save and Publish work without leaving the field first.
    if (capped !== '' && Number(capped) >= min && Number(capped) !== value) onChange(Number(capped));
  };
  const commit = () => {
    const next = text ? Math.max(min, Number(text)) : value;
    setText(null);
    if (next !== value) onChange(next);
  };
  const step = (next: number) => {
    inputRef.current?.blur();
    setText(null);
    onChange(next);
  };

  return {
    typing: text !== null,
    step,
    inputRef,
    inputProps: {
      value: text ?? String(value), onChangeText: type, onFocus: () => setText(String(value)), onBlur: commit, onSubmitEditing: commit,
      keyboardType: 'number-pad', returnKeyType: 'done', selectTextOnFocus: true, maxLength: String(max).length,
      autoComplete: 'off', textContentType: 'none', importantForAutofill: 'no', autoCorrect: false,
    } as const,
  };
}
