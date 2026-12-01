import {
  Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ClientIp, CurrentUser, Roles } from '../common/auth/decorators';
import type { AuthUser } from '../common/auth/auth-user';
import { CatalogService, IMPORT_MAX_BYTES } from './catalog.service';
import { ImportCommitDto, ListActivitiesQuery, UpdateDomainDto } from './catalog.dto';

const Uuid = new ParseUUIDPipe();

/** Portage activities: everyone on staff (and guests) reads; the platform owner imports, restores and rolls back the book. */
@Controller('catalog')
@Roles('platform_owner', 'center_admin', 'specialist')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('domains')
  domains() {
    return this.catalog.domains();
  }

  @Patch('domains/:id')
  @Roles('platform_owner')
  updateDomain(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: UpdateDomainDto, @ClientIp() ip?: string) {
    return this.catalog.updateDomain(u, id, dto, ip);
  }

  @Get('activities')
  list(@Query() q: ListActivitiesQuery) {
    return this.catalog.list(q);
  }

  /** Upload Excel (.xlsx), CSV or PDF → rows to review. Nothing is saved yet. */
  @Post('import/preview')
  @Roles('platform_owner')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: IMPORT_MAX_BYTES, files: 1 } }))
  preview(@UploadedFile() file: Express.Multer.File | undefined) {
    return this.catalog.preview(file);
  }

  @Post('import/commit')
  @Roles('platform_owner')
  @HttpCode(200)
  commit(@CurrentUser() u: AuthUser, @Body() dto: ImportCommitDto, @ClientIp() ip?: string) {
    return this.catalog.commit(u, dto, ip);
  }

  /** Phase 8: the kept versions of the book (each import or restore), newest first. */
  @Get('versions')
  @Roles('platform_owner')
  versions() {
    return this.catalog.versions();
  }

  /** Puts the default book (the first portage.csv import) back. */
  @Post('versions/default/restore')
  @Roles('platform_owner')
  @HttpCode(200)
  restoreDefault(@CurrentUser() u: AuthUser, @ClientIp() ip?: string) {
    return this.catalog.restore(u, 'default', ip);
  }

  /** Puts an earlier version back (roll back an update). */
  @Post('versions/:id/restore')
  @Roles('platform_owner')
  @HttpCode(200)
  restore(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @ClientIp() ip?: string) {
    return this.catalog.restore(u, id, ip);
  }
}
