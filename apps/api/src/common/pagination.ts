import { BadRequestException } from '@nestjs/common';

export interface Pagination {
  page: number;
  pageSize: number;
  offset: number;
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

const MAX_PAGE_SIZE = 200;

export function resolvePagination(
  page?: string,
  pageSize?: string,
  defaultSize = 20,
): Pagination {
  const parsedPage = Number(page ?? 1);
  const parsedSize = Number(pageSize ?? defaultSize);

  if (!Number.isInteger(parsedPage) || parsedPage < 1) {
    throw new BadRequestException('page 必须为大于 0 的整数');
  }
  if (!Number.isInteger(parsedSize) || parsedSize < 1 || parsedSize > MAX_PAGE_SIZE) {
    throw new BadRequestException(`pageSize 必须为 1-${MAX_PAGE_SIZE} 的整数`);
  }

  return { page: parsedPage, pageSize: parsedSize, offset: (parsedPage - 1) * parsedSize };
}

export function toPageResult<T>(items: T[], total: number, p: Pagination): PageResult<T> {
  return { items, total, page: p.page, pageSize: p.pageSize };
}
