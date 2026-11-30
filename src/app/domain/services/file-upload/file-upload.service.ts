import { Injector, Service, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { filter, firstValueFrom, map, take } from 'rxjs';
import { UploadStatus, UploadTask } from './file-upload.model';

@Service()
export class FileUploadService {
  private readonly injector = inject(Injector);

  public upload(url: string, file: File, onProgress?: (percent: number) => void): UploadTask {
    const _progress = signal<number>(0);
    const _status = signal<UploadStatus>('uploading');

    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url, true);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

    // Track upload progress
    if (xhr.upload) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const percent = Math.round((event.loaded * 100) / event.total);
          _progress.set(percent);
          onProgress?.(percent);
        }
      };
    }

    // Handle successful completion
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        _progress.set(100);
        _status.set('completed');
      } else {
        _status.set('error');
      }
    };

    // Handle network errors
    xhr.onerror = () => {
      _status.set('error');
    };

    // Send payload
    xhr.send(file);

    // Return task control block with read-only signals
    return {
      progress: _progress.asReadonly(),
      status: _status.asReadonly(),
      cancel: () => {
        xhr.abort();
        _status.set('error');
      },
    };
  }

  // Resolves once a started upload settles; rejects when it fails or is cancelled.
  public waitForCompletion(task: UploadTask): Promise<void> {
    const isSettled = (status: UploadStatus) => status === 'completed' || status === 'error';

    if (task.status() === 'completed') return Promise.resolve();
    if (task.status() === 'error') return Promise.reject(new Error('Upload failed.'));

    // The service only exposes signals, so bridge the status signal back into a promise.
    return firstValueFrom(
      toObservable(task.status, { injector: this.injector }).pipe(
        filter(isSettled),
        take(1),
        map((status) => {
          if (status !== 'completed') throw new Error('Upload failed.');
        }),
      ),
    );
  }
}
