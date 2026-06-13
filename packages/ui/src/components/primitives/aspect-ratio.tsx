'use client'

import { cn } from '@cherrystudio/ui/lib/utils'
import * as AspectRatioPrimitive from '@radix-ui/react-aspect-ratio'
import * as React from 'react'

function AspectRatio({ className, ...props }: React.ComponentProps<typeof AspectRatioPrimitive.Root>) {
  return <AspectRatioPrimitive.Root data-slot="aspect-ratio" className={cn(className)} {...props} />
}

export { AspectRatio }
