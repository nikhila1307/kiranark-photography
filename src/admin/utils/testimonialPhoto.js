const MAX_EDGE = 1920
const MIN_EDGE = 1280
const MAX_DATA_URL_LENGTH = 700000

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()

    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }

    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Unable to read that photo. Please choose another image.'))
    }

    image.src = url
  })
}

function drawPhoto(image, maxEdge) {
  const longest = Math.max(image.width, image.height)
  const scale = longest > maxEdge ? maxEdge / longest : 1
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const context = canvas.getContext('2d')
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, width, height)

  return canvas
}

function compressCanvas(canvas) {
  let quality = 0.86
  let dataUrl = canvas.toDataURL('image/jpeg', quality)

  while (dataUrl.length > MAX_DATA_URL_LENGTH && quality > 0.68) {
    quality -= 0.06
    dataUrl = canvas.toDataURL('image/jpeg', quality)
  }

  return dataUrl
}

export async function compressTestimonialPhoto(file) {
  if (!file) {
    throw new Error('Please add a photo for this testimonial.')
  }

  if (!String(file.type || '').startsWith('image/')) {
    throw new Error('Please choose a photo file.')
  }

  const image = await loadImage(file)
  let edge = MAX_EDGE

  while (edge >= MIN_EDGE) {
    const dataUrl = compressCanvas(drawPhoto(image, edge))
    if (dataUrl.length <= MAX_DATA_URL_LENGTH) {
      return dataUrl
    }
    edge -= 160
  }

  throw new Error('This photo is too large. Please choose a smaller photo.')
}
