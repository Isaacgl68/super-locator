import { makeStyles, shorthands, tokens } from '@fluentui/react-components';

/** Shared look of the admin list cards (categories, chains, stores): a flat, outlined sheet with lines of text. */
const useCardStyles = makeStyles({
  card: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalXXS,
    minWidth: 0,
    paddingBlock: tokens.spacingVerticalM,
    paddingInline: tokens.spacingHorizontalL,
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground1,
    ...shorthands.border(tokens.strokeWidthThin, 'solid', tokens.colorNeutralStroke2),
    ':hover': shorthands.borderColor(tokens.colorNeutralStroke1),
  },
  head: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', columnGap: tokens.spacingHorizontalS },
  name: { minWidth: 0 },
  // the buttons' icons end where the text does
  actions: { marginInlineEnd: '-6px', color: tokens.colorNeutralForeground3 },
  muted: { color: tokens.colorNeutralForeground3 },
  // last line, on the card's bottom edge also when a neighbour is taller
  foot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 'auto',
    paddingTop: tokens.spacingVerticalS,
    fontVariantNumeric: 'tabular-nums',
  },
});

export default useCardStyles;
