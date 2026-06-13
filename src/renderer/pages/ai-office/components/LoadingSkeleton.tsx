import { motion } from 'motion/react'

/** Loading skeleton shown while the 3D scene initializes */
export function LoadingSkeleton() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-black/5 dark:bg-black/20">
      <div className="flex flex-col items-center gap-4">
        <div className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="h-3 w-3 rounded-full bg-current opacity-30"
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
            />
          ))}
        </div>
        <div className="text-black/40 text-sm dark:text-white/40">Loading 3D Scene...</div>
      </div>
    </div>
  )
}
