import {View} from 'react-native'
import * as Clipboard from 'expo-clipboard'
import {type ModerationDecision} from '@bsky/sdk/moderation'
import {msg} from '@lingui/core/macro'
import {useLingui} from '@lingui/react'
import {Trans} from '@lingui/react/macro'

import {isInvalidHandle} from '#/lib/strings/handles'
import {type Shadow} from '#/state/cache/types'
import {atoms as a, useTheme, web} from '#/alf'
import {NewskieDialog} from '#/components/dialogs/NewskieDialog'
import {Button, ButtonIcon} from '#/components/Button'
import {Clipboard_Stroke2_Corner2_Rounded as ClipboardIcon} from '#/components/icons/Clipboard'
import * as Menu from '#/components/Menu'
import {Text} from '#/components/Typography'
import * as Toast from '#/components/Toast'
import {IS_IOS, IS_NATIVE} from '#/env'
import {RainbowHandle} from '#/features/web3/RainbowHandle'
import {
  getEnsNameFromAtprotoHandle,
  useEnsEthereumAddressForHandle,
} from '#/features/web3/identity'
import {type app} from '#/lexicons'

export function ProfileHeaderHandle({
  profile,
  moderation,
  disableTaps,
}: {
  profile: Shadow<app.bsky.actor.defs.ProfileViewDetailed>
  moderation: ModerationDecision
  disableTaps?: boolean
}) {
  const t = useTheme()
  const {_} = useLingui()
  const invalidHandle = isInvalidHandle(profile.handle)
  const blockHide = profile.viewer?.blocking || profile.viewer?.blockedBy
  const pronouns = profile.pronouns?.trim()
  const showPronouns =
    !!pronouns && !blockHide && !moderation.ui('profileView').blur
  const {
    data: ethereumAddress,
    isFetching: isLookingUpEns,
    isError: ensLookupFailed,
  } = useEnsEthereumAddressForHandle(profile.handle)

  const copyValue = async (
    value: string,
    label: 'username' | 'DID' | 'Ethereum address',
  ) => {
    try {
      await Clipboard.setStringAsync(value)
      const successMessage =
        label === 'username'
          ? msg`Username copied to clipboard`
          : label === 'DID'
            ? msg`DID copied to clipboard`
            : msg`Ethereum address copied to clipboard`
      Toast.show(_(successMessage))
    } catch {
      Toast.show(_(msg`Failed to copy to clipboard`), {type: 'error'})
    }
  }
  return (
    <View
      style={[a.flex_row, a.gap_sm, a.align_center, {maxWidth: '100%'}]}
      pointerEvents={disableTaps ? 'none' : IS_IOS ? 'auto' : 'box-none'}>
      <NewskieDialog profile={profile} disabled={disableTaps} />
      {profile.viewer?.followedBy && !blockHide ? (
        <View style={[t.atoms.bg_contrast_50, a.rounded_xs, a.px_sm, a.py_xs]}>
          <Text style={[t.atoms.text, a.text_sm]}>
            <Trans>Follows you</Trans>
          </Text>
        </View>
      ) : undefined}
      {/*
       * Inner row so a long handle shortens while the pronouns stay whole. The
       * 10pt gap matches the spacing between the follower counts in Metrics.tsx.
       */}
      <View style={[a.flex_row, a.flex_shrink, a.align_center, {gap: 10}]}>
        {invalidHandle ? (
          <Text
            emoji
            numberOfLines={1}
            style={[
              a.flex_shrink,
              a.border,
              a.text_xs,
              a.px_sm,
              a.py_xs,
              a.rounded_xs,
              {borderColor: t.palette.contrast_200},
              web({
                wordBreak: 'break-all',
                direction: 'ltr',
                unicodeBidi: 'isolate',
              }),
            ]}>
            {_(msg`⚠Invalid Handle`)}
          </Text>
        ) : (
          <View style={[a.flex_row, a.align_center, a.flex_shrink, a.gap_2xs]}>
            <Text
              emoji
              numberOfLines={1}
              style={[
                a.flex_shrink,
                a.text_md,
                a.leading_snug,
                t.atoms.text_contrast_medium,
                web({
                  wordBreak: 'break-all',
                  direction: 'ltr',
                  unicodeBidi: 'isolate',
                }),
              ]}>
              <RainbowHandle
                handle={profile.handle}
                prefix="@"
                forceLeftToRight={IS_NATIVE}
              />
            </Text>
            <Menu.Root>
              <Menu.Trigger label={_(msg`Copy profile identifiers`)}>
                {({props}) => (
                  <Button
                    {...props}
                    size="small"
                    color="secondary"
                    variant="ghost"
                    shape="round"
                    label={_(msg`Copy profile identifiers`)}
                    hitSlop={4}>
                    <ButtonIcon icon={ClipboardIcon} size="sm" />
                  </Button>
                )}
              </Menu.Trigger>
              <Menu.Outer style={{minWidth: 190}}>
                <Menu.Group>
                  <Menu.Item
                    label={_(msg`Copy username`)}
                    onPress={() => {
                      void copyValue(profile.handle, 'username')
                    }}>
                    <Menu.ItemText>
                      <Trans>Copy username</Trans>
                    </Menu.ItemText>
                    <Menu.ItemIcon icon={ClipboardIcon} />
                  </Menu.Item>
                  <Menu.Item
                    label={_(msg`Copy DID`)}
                    onPress={() => {
                      void copyValue(profile.did, 'DID')
                    }}>
                    <Menu.ItemText>
                      <Trans>Copy DID</Trans>
                    </Menu.ItemText>
                    <Menu.ItemIcon icon={ClipboardIcon} />
                  </Menu.Item>
                  {getEnsNameFromAtprotoHandle(profile.handle) && (
                    <Menu.Item
                      label={_(msg`Copy Ethereum address`)}
                      disabled={!ethereumAddress}
                      onPress={() => {
                        if (ethereumAddress) {
                          void copyValue(ethereumAddress, 'Ethereum address')
                        }
                      }}>
                      <Menu.ItemText>
                        {ethereumAddress
                          ? _(msg`Copy Ethereum address`)
                          : isLookingUpEns
                            ? _(msg`Looking up ENS address…`)
                            : ensLookupFailed
                              ? _(msg`ENS lookup unavailable`)
                              : _(msg`No Ethereum address found`)}
                      </Menu.ItemText>
                      {ethereumAddress && (
                        <Menu.ItemIcon icon={ClipboardIcon} />
                      )}
                    </Menu.Item>
                  )}
                </Menu.Group>
              </Menu.Outer>
            </Menu.Root>
          </View>
        )}
        {showPronouns && (
          // the handle truncates first so pronouns stay whole on the same line
          <Text
            emoji
            numberOfLines={1}
            testID="profileHeaderPronouns"
            style={[
              a.flex_shrink_0,
              a.text_md,
              a.leading_snug,
              // a step lighter than the handle
              {color: t.palette.contrast_600},
              web({unicodeBidi: 'isolate'}),
            ]}>
            {pronouns}
          </Text>
        )}
      </View>
    </View>
  )
}
