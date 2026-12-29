/* 详情弹层边界:独立 ErrorBoundary + 项目详情弹层。 */
import type { ProjectCard } from "../../../data/model/project.ts";
import type { Collection } from "../../../data/model/user.ts";
import { ErrorBoundary } from "../../../shared/ui/ErrorBoundary.tsx";
import { CardDetail } from "./CardDetail.tsx";
import type { DetailState } from "./DeepReadSlot.tsx";

interface DetailOverlayProps {
  card: ProjectCard;
  detailState: DetailState;
  liked: boolean;
  disliked: boolean;
  collections: Collection[];
  sourceRect: DOMRect | null;
  sourceEl: HTMLElement | null;
  onLike: (repo: string) => void;
  onDislike: (repo: string) => void;
  onUpdateCollections: (collections: Collection[]) => void;
  onClose: () => void;
  onOpenCreator: (owner: string) => void;
}

export function DetailOverlay({
  card,
  detailState,
  liked,
  disliked,
  collections,
  sourceRect,
  sourceEl,
  onLike,
  onDislike,
  onUpdateCollections,
  onClose,
  onOpenCreator,
}: DetailOverlayProps) {
  return (
    <ErrorBoundary label="详情弹层" variant="overlay" onReset={onClose}>
      <CardDetail
        key={card.repo}
        card={card}
        detailState={detailState}
        liked={liked}
        disliked={disliked}
        collections={collections}
        sourceRect={sourceRect}
        sourceEl={sourceEl}
        onLike={onLike}
        onDislike={onDislike}
        onUpdateCollections={onUpdateCollections}
        onClose={onClose}
        onOpenCreator={onOpenCreator}
      />
    </ErrorBoundary>
  );
}
