let selectedFile = null;
let imageBase64 = null;

export const getSelectedFile = () => selectedFile;
export const getImageBase64 = () => imageBase64;

export function initUpload(onImageReady) {
  const fileInput = document.getElementById('fileInput');
  const uploadZone = document.getElementById('uploadZone');
  const previewImg = document.getElementById('previewImg');
  const changePhoto = document.getElementById('changePhoto');

  const triggerFileInput = () => fileInput.click();

  uploadZone.addEventListener('click', triggerFileInput);
  document.getElementById('uploadBtn').addEventListener('click', e => { e.stopPropagation(); triggerFileInput(); });
  changePhoto.addEventListener('click', e => { e.stopPropagation(); triggerFileInput(); });

  fileInput.addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    selectedFile = file;
    const reader = new FileReader();
    reader.onload = ev => {
      imageBase64 = ev.target.result.split(',')[1];
      previewImg.src = ev.target.result;
      previewImg.style.display = 'block';
      changePhoto.style.display = 'block';
      uploadZone.querySelector('.upload-icon').style.display = 'none';
      uploadZone.querySelector('.upload-title').style.display = 'none';
      uploadZone.querySelector('.upload-sub').style.display = 'none';
      uploadZone.querySelector('.upload-btn').style.display = 'none';
      uploadZone.classList.add('has-image');
      onImageReady();
    };
    reader.readAsDataURL(file);
  });

  uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.classList.add('drag-over'); });
  uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('drag-over'));
  uploadZone.addEventListener('drop', e => {
    e.preventDefault();
    uploadZone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file?.type.startsWith('image/')) {
      fileInput.files = e.dataTransfer.files;
      fileInput.dispatchEvent(new Event('change'));
    }
  });
}

export function resetUpload() {
  selectedFile = null;
  imageBase64 = null;
  const fileInput = document.getElementById('fileInput');
  const uploadZone = document.getElementById('uploadZone');
  fileInput.value = '';
  document.getElementById('previewImg').style.display = 'none';
  document.getElementById('previewImg').src = '';
  document.getElementById('changePhoto').style.display = 'none';
  uploadZone.querySelector('.upload-icon').style.display = 'flex';
  uploadZone.querySelector('.upload-title').style.display = 'block';
  uploadZone.querySelector('.upload-sub').style.display = 'block';
  uploadZone.querySelector('.upload-btn').style.display = 'inline-flex';
  uploadZone.classList.remove('has-image');
}
