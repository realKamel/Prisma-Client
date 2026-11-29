import { HttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, of } from 'rxjs';
import { AuthStoreService } from '../../../core/services/auth/auth-store.service';
import { PagedResult } from '../../../shared/models/paged-result.model';
import { Teacher } from '../../student/models/teacher.model';
import { TeacherCatalogService } from '../../teacher/services/teacher-catalog.service';
import { ChatDirectoryService } from './chat-directory.service';

const teacher: Teacher = {
  id: 't1',
  firstName: 'Mona',
  secondName: 'Adel',
  subject: 'Physics',
  lessonsCount: 0,
  featured: false,
  imageUrl: null,
  academicYears: [],
};

function page(items: Teacher[]): PagedResult<Teacher> {
  return {
    items,
    pageNumber: 1,
    pageSize: 50,
    totalCount: items.length,
    totalPages: 1,
    hasPreviousPage: false,
    hasNextPage: false,
  };
}

describe('ChatDirectoryService', () => {
  const role = signal<string | null>('student');
  let getTeachersCalls = 0;
  let getTeachersImpl: () => Observable<PagedResult<Teacher>> = () => of(page([teacher]));

  beforeEach(() => {
    role.set('student');
    getTeachersCalls = 0;
    getTeachersImpl = () => of(page([teacher]));

    TestBed.configureTestingModule({
      providers: [
        { provide: HttpClient, useValue: {} },
        { provide: AuthStoreService, useValue: { role } },
        {
          provide: TeacherCatalogService,
          useValue: {
            getTeachers: () => {
              getTeachersCalls += 1;
              return getTeachersImpl();
            },
            getTeacherProfile: () => of(null),
          },
        },
      ],
    });
  });

  it('reloads the address book after reset', async () => {
    const directory = TestBed.inject(ChatDirectoryService);

    await directory.ensureLoaded();
    expect(directory.find('t1')?.name).toBe('Mona Adel');

    directory.reset();
    expect(directory.find('t1')).toBeUndefined();

    await directory.ensureLoaded();
    expect(getTeachersCalls).toBe(2);
    expect(directory.find('t1')).toBeDefined();
  });

  it('discards a load that finishes after reset', async () => {
    const deferred: { emit?: () => void } = {};
    getTeachersImpl = () =>
      new Observable<PagedResult<Teacher>>((subscriber) => {
        deferred.emit = () => {
          subscriber.next(page([teacher]));
          subscriber.complete();
        };
      });

    const directory = TestBed.inject(ChatDirectoryService);
    const load = directory.ensureLoaded();

    directory.reset();
    deferred.emit!();
    await load;

    expect(directory.find('t1')).toBeUndefined();
  });
});
