import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Do not log raw user data or URL hash tokens
  }

  handleRecover = (): void => {
    window.location.hash = '';
    this.setState({ hasError: false });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-lg border border-ivory-border overflow-hidden">
            <div aria-hidden="true" className="h-1.5 w-full bg-gradient-to-r from-wine via-gold to-pine" />
            <div className="p-6 sm:p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-wine-soft text-wine flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" aria-hidden="true" />
              </div>
              <h1 className="font-display text-xl font-bold text-graphite">
                Ops! Algo inesperado aconteceu
              </h1>
              <p className="text-sm text-graphite-muted leading-relaxed">
                Não foi possível exibir esta página. O link pode estar incompleto ou corrompido.
              </p>
              <button
                type="button"
                onClick={this.handleRecover}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-pine hover:bg-pine-dark text-ivory font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/40"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Voltar para a página inicial
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
