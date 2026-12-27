import { Text, makeStyles, tokens } from '@fluentui/react-components';

const NARROW = '@media (max-width: 1100px)'; // as in NavRail: only the drawing is left

const useStyles = makeStyles({
  root: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS, color: tokens.colorNeutralForeground1 },
  mark: { width: '24px', height: '24px', flexShrink: 0 },
  text: { [NARROW]: { display: 'none' } },
});

/** The admin app's name with its mark: a store's plan, walls with a door and the aisles (public/admin.svg is the same). */
export default function Wordmark() {
  const styles = useStyles();
  return (
    <div className={styles.root}>
      <svg className={styles.mark} viewBox="3 3 18 18" fill="none" aria-hidden>
        <path d="M14 19.5H4.5v-15h15v15H18" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8.5 8v8M12 8v8" stroke={tokens.colorBrandForeground1} strokeWidth="1.75" />
        <rect x="14.75" y="8" width="2" height="4" fill="currentColor" />
      </svg>
      <Text className={styles.text} size={400} weight="semibold">Super Admin</Text>
    </div>
  );
}
