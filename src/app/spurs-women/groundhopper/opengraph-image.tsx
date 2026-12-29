import { CARD_SIZE } from '@/lib/og/cards';
import { CARD_CONTENT_TYPE, renderTitleCard } from '@/lib/og/render';
import { INDEX_TITLE_CARDS, titleCardAlt } from '@/lib/og/title-cards';

export const alt = titleCardAlt(INDEX_TITLE_CARDS.groundhopper);
export const size = CARD_SIZE;
export const contentType = CARD_CONTENT_TYPE;

export default function Image() {
  return renderTitleCard(INDEX_TITLE_CARDS.groundhopper);
}
