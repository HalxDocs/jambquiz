import { HugeiconsIcon } from '@hugeicons/react'
import { BandageIcon, LockIcon } from '@hugeicons/core-free-icons'

export default function PatchesModal({ topicCount = 0, lockedCount = 0, onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-5 max-w-sm w-full shadow-2xl">
        <h3 className="text-base font-bold font-display text-[#111] mb-1">Activate My Patches</h3>
        <p className="text-xs text-[#888] font-label mb-2">
          {topicCount > 0
            ? `You have ${topicCount} topic${topicCount === 1 ? '' : 's'} to patch. Review the corrections and retake them until you pass.`
            : 'Activate Patches to focus on your weak topics. Any topic you score below 50% on will show up here for corrections and retakes.'}
        </p>
        <p className="text-xs text-[#888] font-label mb-5">
          Topics from tests you took are <span className="font-bold text-[#111]">free</span>.
          {lockedCount > 0 && (
            <span className="inline-flex items-center gap-1.5 align-[-3px]">
              <HugeiconsIcon icon={LockIcon} size={12} color="currentColor" />
              {lockedCount} catch-up topic{lockedCount === 1 ? '' : 's'} from tests you missed need{lockedCount === 1 ? 's' : ''} an active plan.
            </span>
          )}
        </p>
        <div className="flex gap-2">
          <button onClick={onCancel} className="flex-1 bg-[#F3F3F2] text-[#888] rounded-xl py-3 text-sm font-bold font-label hover:bg-[#E5E5E5] transition-colors">
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 rounded-xl py-3 text-sm font-bold font-display transition-colors bg-red-700 text-white hover:bg-red-800"
          >
            <span className="inline-flex items-center justify-center gap-2 w-full">
              <HugeiconsIcon icon={BandageIcon} size={15} color="currentColor" />
              Activate
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
