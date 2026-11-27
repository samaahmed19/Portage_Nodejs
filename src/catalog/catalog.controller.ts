import {
  Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Res, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { ClientIp, CurrentUser, Roles } from '../common/auth/decorators';
import type { AuthUser } from '../common/auth/auth-user';
import { CatalogService, IMPORT_MAX_BYTES } from './catalog.service';
import { ActivityDto, ImportCommitDto, ListActivitiesQuery, UpdateActivityDto, UpdateDomainDto } from './catalog.dto';

const Uuid = new ParseUUIDPipe();

/** Portage activities: everyone on staff (and guests) reads; the platform owner manages. */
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

  @Post('activities')
  @Roles('platform_owner')
  create(@CurrentUser() u: AuthUser, @Body() dto: ActivityDto, @ClientIp() ip?: string) {
    return this.catalog.create(u, dto, ip);
  }

  @Patch('activities/:id')
  @Roles('platform_owner')
  update(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: UpdateActivityDto, @ClientIp() ip?: string) {
    return this.catalog.update(u, id, dto, ip);
  }

  @Delete('activities/:id')
  @Roles('platform_owner')
  @HttpCode(204)
  async remove(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @ClientIp() ip?: string): Promise<void> {
    await this.catalog.remove(u, id, ip);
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

  @Get('export')
  async export(@Query('format') format: string | undefined, @Res() res: Response): Promise<void> {
    const file = await this.catalog.exportFile(format === 'xlsx' ? 'xlsx' : 'csv');
    send(res, file);
  }

  @Get('template')
  async template(@Query('format') format: string | undefined, @Res() res: Response): Promise<void> {
    const file = await this.catalog.exportFile(format === 'xlsx' ? 'xlsx' : 'csv', true);
    send(res, file);
  }
}

function send(res: Response, file: { data: Buffer; type: string; name: string }): void {
  res.setHeader('Content-Type', file.type);
  res.setHeader('Content-Disposition', `attachment; filename="${file.name}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(file.data);
}
