import React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'spurs';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  fullWidth?: boolean;
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      loading = false,
      icon,
      iconPosition = 'left',
      fullWidth = false,
      asChild = false,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    // No Tailwind focus utilities here: they'd beat the .button:focus-visible
    // outline in main-theme.css (3px amber in dark mode) and spurs-theme.css.
    const baseClasses = 'button transition-all duration-200';

    const variantClasses = {
      primary: 'button primary',
      secondary: 'button secondary',
      // bg-none, bg-transparent/dark:bg-transparent and shadow-none are required,
      // not decorative: the shared "button" class in baseClasses (needed for
      // focus/transition styles) also carries main-theme.css's .button base rule
      // and, in dark mode, globals.css's ".dark .button" rule - ghost has no
      // other variant class to beat those with. The light-mode .button sets its
      // green gradient via the `background` shorthand, which lands in
      // background-image, so bg-transparent (background-color only) doesn't
      // clear it - bg-none does. shadow-none drops .button's green glow.
      // Without all three it renders as a filled button instead of "text-only".
      ghost:
        'bg-none bg-transparent dark:bg-transparent shadow-none text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-gray-100 dark:hover:bg-gray-800',
      spurs: 'spurs-button',
    };

    const sizeClasses = {
      xs: '!px-1.5 !py-1 text-sm',
      sm: '!px-3 !py-1.5 text-sm',
      md: '!px-4 !py-2 text-base',
      lg: '!px-6 !py-3 text-lg',
    };

    const widthClasses = fullWidth ? 'w-full' : '';
    const disabledClasses = disabled || loading ? 'opacity-50 cursor-not-allowed' : '';

    const buttonClasses = cn(
      baseClasses,
      variantClasses[variant],
      sizeClasses[size],
      widthClasses,
      disabledClasses,
      className
    );

    const renderIcon = () => {
      if (!icon) return null;
      return <span className={cn('flex-shrink-0', iconPosition === 'left' ? 'mr-2' : 'ml-2')}>{icon}</span>;
    };

    const renderContent = () => {
      if (loading) {
        return (
          <>
            <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2" />
            {children}
          </>
        );
      }

      return (
        <>
          {iconPosition === 'left' && renderIcon()}
          {children}
          {iconPosition === 'right' && renderIcon()}
        </>
      );
    };

    if (asChild && React.isValidElement<{ className?: string }>(children)) {
      const clonedProps: Record<string, unknown> = {
        className: cn(buttonClasses, children.props.className),
        ref,
        disabled: disabled || loading,
        ...props,
      };
      return React.cloneElement(children, clonedProps);
    }

    return (
      <button className={buttonClasses} ref={ref} disabled={disabled || loading} {...props}>
        {renderContent()}
      </button>
    );
  }
);

Button.displayName = 'Button';
