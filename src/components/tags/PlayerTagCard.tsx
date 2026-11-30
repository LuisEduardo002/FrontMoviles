import { MaterialDesignIcons } from '@react-native-vector-icons/material-design-icons';
import { Text, View } from 'react-native';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Field from '@/components/ui/Field';
import Notice from '@/components/ui/Notice';
import { Body, Caption, Heading } from '@/components/ui/Typography';
import { useRiddleSolver } from '@/hooks/useRiddleSolver';
import { CardTitleRowToken, PlayerTagCardToken } from '@/theme/Token';
import { colors } from '@/theme/tokens';
import type { PlayerTag, SolveRiddleResult } from '@/types';
import { formatDateTime } from '@/utils/format';
import { openInMaps } from '@/utils/maps';

/**
 * Un tag visto por el jugador. Los visibles traen "Cómo llegar" mientras se
 * puedan cazar; los ocultos muestran su pista y, si tienen acertijo, permiten
 * responderlo para desbloquear la ubicación.
 */
export default function PlayerTagCard({
  tag,
  canHunt,
  onRiddleSolved,
}: {
  tag: PlayerTag;
  canHunt: boolean;
  onRiddleSolved?: (tagId: string, result: SolveRiddleResult) => void;
}) {
  const hasLocation = tag.latitude != null && tag.longitude != null;
  const canSolveRiddle =
    canHunt && !tag.foundByMe && tag.isHidden && tag.hasRiddle && !tag.riddleSolved && !hasLocation;

  return (
    <Card>
      <View className={CardTitleRowToken.container}>
        <Heading level="h3" className={CardTitleRowToken.title} numberOfLines={2}>
          {tag.name}
        </Heading>
        <Badge text={`+${tag.pointsReward} pts`} tone={tag.foundByMe ? 'muted' : 'primary'} />
      </View>
      <View className={PlayerTagCardToken.badges}>
        {tag.foundByMe && <Badge text="Encontrado" tone="primary" />}
        {tag.isHidden && <Badge text="Oculto" tone="secondary" />}
        {tag.isHidden && tag.riddleSolved && !tag.foundByMe && (
          <Badge text="Ubicación revelada" tone="primary" />
        )}
      </View>
      {!!tag.description && <Body muted>{tag.description}</Body>}
      {!!tag.clueText && (
        <View className={PlayerTagCardToken.clue}>
          <MaterialDesignIcons name="lightbulb-on-outline" size={PlayerTagCardToken.iconSize} color={colors.secondary} />
          <Text className={PlayerTagCardToken.clueText}>{tag.clueText}</Text>
        </View>
      )}
      {canSolveRiddle && <RiddleForm tagId={tag.id} onSolved={onRiddleSolved} />}
      {!canHunt && !tag.foundByMe && tag.isHidden && tag.hasRiddle && !tag.riddleSolved && (
        <Caption>Podrás responder el acertijo cuando el evento esté en curso.</Caption>
      )}
      {tag.foundByMe && !!tag.foundAt && <Caption>Lo encontraste el {formatDateTime(tag.foundAt)}</Caption>}
      {!tag.foundByMe && canHunt && hasLocation && (
        <Button
          text="Cómo llegar"
          icon="map-marker-radius"
          variant="secondary"
          onPress={() => openInMaps(tag.latitude as number, tag.longitude as number, tag.name)}
        />
      )}
    </Card>
  );
}

function RiddleForm({
  tagId,
  onSolved,
}: {
  tagId: string;
  onSolved?: (tagId: string, result: SolveRiddleResult) => void;
}) {
  const riddle = useRiddleSolver(tagId, onSolved);

  return (
    <View className={PlayerTagCardToken.riddleBox}>
      <Field
        control={riddle.control}
        name="answer"
        label="Resuelve el acertijo"
        placeholder="Escribe tu respuesta"
        autoCapitalize="sentences"
        returnKeyType="send"
        onSubmitEditing={riddle.submit}
        rules={{ required: 'Escribe tu respuesta' }}
      />
      <Notice message={riddle.error} />
      <Button
        text={riddle.isSubmitting ? 'Verificando…' : 'Revelar ubicación'}
        icon="lock-open-outline"
        variant="secondary"
        onPress={riddle.submit}
        disabled={riddle.isSubmitting}
      />
    </View>
  );
}
