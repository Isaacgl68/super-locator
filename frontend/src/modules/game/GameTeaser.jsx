import React from 'react';
import { Button, makeStyles, mergeClasses } from '@fluentui/react-components';
import { CartFilled } from '@fluentui/react-icons';
import { useTranslation } from 'react-i18next';
import { Can, Cereal, PickleJar } from '../../shared/characters/Groceries.jsx';
import { C } from '../../shared/characters/palette.js';
import { DISPLAY_FONT } from '../../shared/userTheme.js';

const NARROW = '@media (max-width: 640px)';

const useStyles = makeStyles({
  root: { boxSizing: 'border-box', width: '100%', maxWidth: '1128px', paddingInline: '24px', [NARROW]: { paddingInline: '16px' } },
  // A shelf like Shimi's, in the hero's yellow
  shelf: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: '24px',
    paddingInline: '24px',
    backgroundColor: C.yellow,
    color: C.ink,
    borderRadius: '6px 6px 0 0',
    borderBottomWidth: '12px',
    borderBottomStyle: 'solid',
    borderBottomColor: C.green,
    [NARROW]: { paddingInline: '16px', gap: '12px' },
  },
  goods: { display: 'flex', alignItems: 'flex-end', columnGap: '8px', flexShrink: 0 },
  item: { display: 'block' },
  cereal: { width: '77px', height: '115px', [NARROW]: { display: 'none' } },
  jar: { width: '72px', height: '104px', [NARROW]: { width: '66px', height: '95px' } },
  can: { width: '53px', height: '67px', [NARROW]: { display: 'none' } },
  text: { flex: 1, minWidth: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px', paddingBlock: '20px' },
  words: { flex: '1 1 300px' },
  title: { margin: 0, fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: '40px', lineHeight: '40px' },
  about: { margin: '4px 0 0', maxWidth: '32em', fontSize: '18px', lineHeight: '25px', textWrap: 'balance' },
});

/** The mini game on the home page. @param {() => void} onPlay opens it */
export default function GameTeaser({ onPlay }) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <section className={styles.root}>
      <div className={styles.shelf}>
        <div className={styles.goods}>
          <Cereal className={mergeClasses(styles.item, styles.cereal)} />
          <PickleJar className={mergeClasses(styles.item, styles.jar)} />
          <Can className={mergeClasses(styles.item, styles.can)} />
        </div>
        <div className={styles.text}>
          <div className={styles.words}>
            <h2 className={styles.title}>{t('game.title')}</h2>
            <p className={styles.about}>{t('game.teaser')}</p>
          </div>
          <Button appearance="primary" size="large" icon={<CartFilled />} onClick={onPlay}>{t('game.play')}</Button>
        </div>
      </div>
    </section>
  );
}
