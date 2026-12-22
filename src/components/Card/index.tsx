import type { ReactNode } from 'react';
import { Box, Text } from 'ink';
import { useTheme } from '../../theme/useTheme.js';
import type { EvaPalette } from '../../theme/tokens.js';

/** Архетип карточки (eu-episode-card / eu-monolith-card / eu-chamber-card оригинала). */
export type CardArchetype = 'episode' | 'monolith' | 'chamber';
/** Состояние заливки chamber-карты (data-vote оригинала). */
export type ChamberVote = 'approved' | 'rejected' | 'deliberating';

export interface CardProps {
  archetype?: CardArchetype;
  /** Итог голосования chamber-карты. */
  vote?: ChamberVote;
  /** Заголовок карточки (номер эпизода, узел совета и т.п.). */
  title?: ReactNode;
  /** Японский глосс рядом с заголовком. */
  titleJp?: ReactNode;
  /** Внешняя ширина в ячейках. */
  width?: number;
  children?: ReactNode;
}

const VOTE_COLOR: Record<ChamberVote, keyof EvaPalette> = {
  approved: 'mint',
  rejected: 'alert',
  deliberating: 'accent',
};

const VOTE_LABEL: Record<ChamberVote, string> = {
  approved: 'APPROVED // 可決',
  rejected: 'REJECTED // 否決',
  deliberating: 'DELIBERATING // 審議',
};

/** Карточка-панель: episode (двойная рамка), monolith (жирная, глухая), chamber (голос). */
export function Card({
  archetype = 'episode',
  vote = 'approved',
  title,
  titleJp,
  width,
  children,
}: CardProps) {
  const { palette } = useTheme();
  const borderStyle = archetype === 'episode' ? 'double' : archetype === 'monolith' ? 'bold' : 'single';
  const borderColor =
    archetype === 'episode'
      ? palette.accent
      : archetype === 'monolith'
        ? palette.muted
        : palette[VOTE_COLOR[vote]];
  const hasTitle = title !== undefined && title !== null;
  const hasJp = titleJp !== undefined && titleJp !== null;
  return (
    <Box
      borderStyle={borderStyle}
      borderColor={borderColor}
      flexDirection="column"
      paddingX={1}
      width={width}
    >
      {hasTitle || hasJp ? (
        <Text>
          {archetype === 'episode' ? (
            <>
              <Text bold color={palette.accent}>
                EPISODE:{' '}
              </Text>
              <Text bold color={palette.ink}>
                {title}
              </Text>
              {hasJp ? <Text color={palette.muted}> {titleJp}</Text> : null}
            </>
          ) : archetype === 'monolith' ? (
            <Text bold dimColor>
              {title}
              {hasJp ? ' ' : ''}
              {hasJp ? titleJp : null}
            </Text>
          ) : (
            <>
              <Text bold color={palette.ink}>
                {title}
              </Text>
              {hasJp ? <Text color={palette.muted}> {titleJp}</Text> : null}
              {/* NBSP склеивает «·» с лейблом: перенос не оставляет висячий «·». */}
              <Text color={borderColor}>{` ·\u00A0${VOTE_LABEL[vote]}`}</Text>
            </>
          )}
        </Text>
      ) : null}
      {children}
    </Box>
  );
}
