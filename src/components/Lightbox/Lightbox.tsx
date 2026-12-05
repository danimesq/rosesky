import {useCallback} from 'react'
import * as Clipboard from 'expo-clipboard'
import {useLingui} from '@lingui/react/macro'

import {shareImageModal} from '#/lib/media/manip'
import {useSaveImageToMediaLibrary} from '#/lib/media/save-image'
import ImageView from '#/components/Lightbox/pager/ImagePager'
import {useLightbox, useLightboxControls} from '#/components/Lightbox/state'
import * as Toast from '#/components/Toast'

export function Lightbox() {
  const {activeLightbox} = useLightbox()
  const {closeLightbox} = useLightboxControls()

  const onClose = useCallback(() => {
    closeLightbox()
  }, [closeLightbox])

  const saveImageToAlbum = useSaveImageToMediaLibrary()
  const {t: l} = useLingui()

  return (
    <ImageView
      lightbox={activeLightbox}
      onRequestClose={onClose}
      onPressSave={uri => void saveImageToAlbum(uri)}
      onPressShare={uri => void shareImageModal({uri})}
      onPressCopyCid={cid => {
        void Clipboard.setStringAsync(cid).then(
          () => Toast.show(l`CID copied to clipboard`),
          () => Toast.show(l`Failed to copy CID`, {type: 'error'}),
        )
      }}
    />
  )
}
