import { useState } from 'react'
import { CLOSE_PATH } from '../reports/detailIcons'
import { DialogScaffold } from './CounterDialog'

export type Limits = { speed: number; distance: number; fuel: number }

type Field = {
  key: keyof Limits
  label: string
  min: number
  max: number
}

const FIELDS: Field[] = [
  { key: 'speed', label: 'Speed Limit (kmph)', min: 40, max: 100 },
  { key: 'distance', label: 'Distance Limit (kms)', min: 50, max: 300 },
  { key: 'fuel', label: 'Fuel Limit', min: 20, max: 100 },
]

/** The slider track the reference bubble is positioned against, in px. */
const TRACK = 384

/**
 * Dashboard Limits dialog, cloned from the reference capture: three black
 * range sliders with value bubbles, followed by the yellow Submit button.
 */
export function LimitsDialog({
  limits,
  note,
  onClose,
  onSubmit,
}: {
  limits: Limits
  /** Standing honest disclosure: these thresholds are not saved anywhere. */
  note?: string
  onClose: () => void
  onSubmit: (next: Limits) => void
}) {
  const [draft, setDraft] = useState<Limits>(limits)

  return (
    <DialogScaffold onClose={onClose}>
      <section
        role="dialog"
        tabIndex={-1}
        aria-modal="true"
        aria-label="Limits"
        className="flex flex-col relative z-50 w-full box-border bg-content1 outline-none mx-1 my-1 sm:mx-6 sm:my-16 max-w-md rounded-large shadow-small overflow-y-hidden"
      >
        <svg
          stroke="currentColor"
          fill="currentColor"
          strokeWidth="0"
          viewBox="0 0 1024 1024"
          fillRule="evenodd"
          role="button"
          aria-label="Close"
          className="absolute appearance-none select-none top-1 end-1 p-2 text-foreground-500 rounded-full hover:bg-default-100 active:bg-default-200 tap-highlight-transparent outline-none z-50"
          height="50"
          width="50"
          onClick={onClose}
        >
          <path d={CLOSE_PATH} />
        </svg>
        <div
          className="flex flex-1 flex-col gap-3 p-4"
          style={{ flex: '1 1 0%', overflowY: 'auto', maxHeight: '100vh' }}
        >
          <div className="flex flex-col gap-1 p-2">
            <div className="mb-1 flex-row">
              <h3 className="text-2xl">Limits</h3>
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault()
                onSubmit(draft)
              }}
            >
              <div className="flex flex-col gap-1 p-2">
                {FIELDS.map((field) => {
                  const value = draft[field.key]
                  return (
                    <div key={field.key} className="py-2">
                      <p>{field.label}</p>
                      <div className="mt-6 grid grid-cols-1 gap-5">
                        <div className="relative w-full max-w-md">
                          <div
                            className="absolute -top-6 w-12 rounded-md bg-black text-center text-white shadow-md"
                            style={{
                              left: ((value - field.min) / (field.max - field.min)) * TRACK,
                              transform: 'translateX(-50%)',
                            }}
                          >
                            {value}
                          </div>
                          <input
                            min={field.min}
                            max={field.max}
                            step={5}
                            className="h-4 w-full cursor-pointer rounded-full accent-black"
                            type="range"
                            value={value}
                            aria-label={field.label}
                            onChange={(event) =>
                              setDraft((prev) => ({ ...prev, [field.key]: Number(event.target.value) }))
                            }
                          />
                        </div>
                      </div>
                    </div>
                  )
                })}
                {note ? (
                  <p className="px-2 text-xs leading-snug text-gray-500" role="note">
                    {note}
                  </p>
                ) : null}
                <div className="flex justify-center gap-2 pt-5">
                  <button
                    className="z-0 group relative inline-flex items-center justify-center box-border appearance-none select-none whitespace-nowrap font-normal subpixel-antialiased overflow-hidden tap-highlight-transparent outline-none px-6 min-w-24 h-12 gap-3 transition-transform-colors-opacity motion-reduce:transition-none rounded-medium border text-lg"
                    type="button"
                    onClick={onClose}
                  >
                    Cancel
                  </button>
                  <button
                    className="z-0 group relative inline-flex items-center justify-center box-border appearance-none select-none whitespace-nowrap font-normal subpixel-antialiased overflow-hidden tap-highlight-transparent outline-none px-6 min-w-24 h-12 gap-3 transition-transform-colors-opacity motion-reduce:transition-none text-neo-black bg-neo-yellow rounded-medium text-lg"
                    type="submit"
                  >
                    Submit
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </section>
    </DialogScaffold>
  )
}
