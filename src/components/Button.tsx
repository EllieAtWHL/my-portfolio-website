import React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'link' | 'ghost';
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
    // No Tailwind focus or transition utilities here: they'd beat the
    // .button rules in main-theme.css (the 3px pearl focus ring in dark mode,
    // and a transition limited to colours so the focus ring doesn't animate)
    // and in spurs-theme.css.
    const baseClasses = 'button';

    // primary = the main action (solid), secondary = other actions (tonal),
    // link = the least important ones, as text. See VISUAL_LANGUAGE.md "Buttons".
    // Spurs Women uses the same levels: spurs-theme.css gives them its colours
    // inside .spurs-wrapper (WEB-358).
    const variantClasses = {
      primary: 'button primary',
      secondary: 'button secondary',
      link: 'button link',
      // Icon-only and quiet buttons (dismiss, close, the footer's cookie
      // settings, game hints): no fill until hovered. Styled in main-theme.css.
      ghost: 'button ghost',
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
      // A link keeps its button height (so it's as easy to tap) but not the
      // side padding, so its text lines up with the text around it.
      variant === 'link' && '!px-1',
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
