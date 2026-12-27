import { makeStyles } from '@fluentui/react-components';

/**
 * `shine`: draws attention to a coloured button without moving it. A shine passes over it for a second when it comes up and every
 * 8 seconds; none when it is about to be used, or with reduced motion. Put it first in `mergeClasses`: the button's own `position` wins.
 */
export const useShineStyles = makeStyles({
  shine: {
    position: 'relative',
    overflow: 'hidden',
    '::before': {
      content: '""',
      position: 'absolute',
      inset: 0,
      pointerEvents: 'none',
      backgroundImage: 'linear-gradient(110deg, transparent 30%, rgba(255, 255, 255, 0.55) 50%, transparent 70%)',
      transform: 'translateX(-100%)',
      animationName: {
        '0%': { transform: 'translateX(-100%)' },
        '14%': { transform: 'translateX(100%)' },
        '100%': { transform: 'translateX(100%)' },
      },
      animationDuration: '8s',
      animationDelay: '900ms',
      animationIterationCount: 'infinite',
      '@media (prefers-reduced-motion: reduce)': { animationName: 'none' },
    },
    ':hover::before': { animationName: 'none' },
    ':focus-visible::before': { animationName: 'none' },
  },
});
