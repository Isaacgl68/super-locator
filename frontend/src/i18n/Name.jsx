/**
 * A name from the data inside a translated text, for <Trans components={{ name: <Name text={...} /> }}>: kept apart from the
 * text around it, as it may be in the other direction (Hebrew / English), and never read as markup.
 */
export default function Name({ text }) {
  return <bdi>{text}</bdi>;
}
