import { Global, Module } from '@nestjs/common';
import { AccountsService } from './accounts.service';
import { SessionsService } from './sessions.service';

@Global()
@Module({
  providers: [AccountsService, SessionsService],
  exports: [AccountsService, SessionsService],
})
export class AccountsModule {}
