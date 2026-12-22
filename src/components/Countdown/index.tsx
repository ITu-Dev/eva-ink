import { Box, Text } from 'ink';
import { SevenSeg } from '../../primitives/SevenSeg.js';
import { useTheme } from '../../theme/useTheme.js';

export interface CountdownProps {
  /** минуты, одна цифра строкой */
  mins: string;
  /** секунды, две цифры с ведущим нулём */
  secs: string;
  /** сотые, две цифры с ведущим нулём */
  centis: string;
  /** окраска шасси: internal — багровая, external — кислотная */
  power?: 'internal' | 'external';
  /** двойные сегменты (═/║); по умолчанию вкл */
  bold?: boolean;
}

/**
 * Обратный отсчёт «活動限界まで» на SevenSeg: M:SS.CC в рамке-шасси
 * с индикатором питания (内部 INTERNAL / 外部 EXTERNAL). Проп power
 * (data-power оригинала) перекрашивает шасси и поджигает свой индикатор.
 */
export function Countdown({ mins, secs, centis, power = 'internal', bold = true }: CountdownProps) {
  const { palette } = useTheme();
  const color = power === 'internal' ? palette.alert : palette.mint;
  return (
    <Box borderStyle="single" borderColor={color} flexDirection="column" paddingX={1}>
      <Text color={color}>
        <Text bold>活動限界まで</Text>
        {' ACTIVE TIME REMAINING'}
      </Text>
      <SevenSeg
        value={`${mins ?? '0'}:${secs ?? '00'}.${centis ?? '00'}`}
        bold={bold}
        tone={power === 'internal' ? 'alert' : 'mint'}
      />
      <Text>
        <Text color={color} bold={power === 'internal'} dimColor={power !== 'internal'}>
          {'[ 内部 INTERNAL ]'}
        </Text>{' '}
        <Text color={color} bold={power === 'external'} dimColor={power !== 'external'}>
          {'[ 外部 EXTERNAL ]'}
        </Text>
      </Text>
    </Box>
  );
}
