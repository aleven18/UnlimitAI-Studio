import { Component, type ReactNode } from 'react'
import { loggerService } from '@logger'

const logger = loggerService.withContext('WebGLErrorBoundary')

interface ErrorBoundaryProps {
  fallback: ReactNode
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

/** ErrorBoundary that catches WebGL runtime errors and renders a fallback */
export class WebGLErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    logger.error('WebGLErrorBoundary caught error:', error)
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    logger.error('WebGLErrorBoundary componentDidCatch:', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}
